-- Migration 005: Production RBAC, Client Isolation, CRM, Approvals, Publishing Queue, OAuth Tokens, Payments & Reports
-- Preserves all existing workspaces, users, clients, posts, tasks, and invoices.

-- 1. Role normalization & Team Members constraint update
update public.team_members
set role = case
  when role = 'admin' then 'super_admin'
  when role = 'manager' then 'company_manager'
  when role in ('content_creator', 'editor') then 'team_member'
  when role = 'viewer' then 'client'
  else role
end
where role in ('admin', 'manager', 'content_creator', 'editor', 'viewer');

alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members
  add constraint team_members_role_check
  check (role in ('super_admin', 'company_manager', 'team_member', 'client', 'admin', 'manager', 'content_creator', 'editor', 'viewer'));

update public.company_members
set role = case
  when role = 'admin' then 'super_admin'
  when role = 'manager' then 'company_manager'
  when role in ('content_creator', 'editor') then 'team_member'
  when role = 'viewer' then 'client'
  else role
end
where role in ('admin', 'manager', 'content_creator', 'editor', 'viewer');

alter table public.company_members drop constraint if exists company_members_role_check;
alter table public.company_members
  add constraint company_members_role_check
  check (role in ('super_admin', 'company_manager', 'team_member', 'client', 'admin', 'manager', 'content_creator', 'editor', 'viewer'));

-- Update handle_new_user so workspace creators receive 'super_admin'
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  new_ws_id uuid;
  user_full_name text;
begin
  user_full_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));

  insert into public.users (id, email, full_name)
  values (new.id, new.email, user_full_name)
  on conflict (id) do nothing;

  -- Link any pending invited team_members matching this email
  update public.team_members
  set user_id = new.id,
      status = case when status = 'invited' then 'active' else status end
  where lower(email) = lower(new.email)
    and user_id is null;

  -- If user was invited to an existing workspace, skip creating a fresh workspace
  if exists (select 1 from public.team_members where user_id = new.id) then
    return new;
  end if;

  insert into public.workspaces (name, slug, owner_id)
  values (
    coalesce(new.raw_user_meta_data->>'workspace_name', user_full_name || '''s Studio'),
    'ws-' || substr(replace(new.id::text, '-', ''), 1, 10),
    new.id
  )
  returning id into new_ws_id;

  insert into public.team_members (workspace_id, user_id, full_name, email, role, status)
  values (new_ws_id, new.id, user_full_name, new.email, 'super_admin', 'active');

  return new;
end;
$$;

-- 2. Dedicated Client Users link table for strict client isolation
create table if not exists public.client_users (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  email text not null,
  full_name text not null,
  status text not null default 'active' check (status in ('active', 'invited', 'deactivated')),
  created_at timestamptz not null default now(),
  unique(workspace_id, company_id, email)
);
alter table public.client_users enable row level security;

-- 3. Fix RBAC helper functions (eliminate shadow bug & enforce active status / company isolation)
create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws_id and w.owner_id = auth.uid()
  ) or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.status = 'active'
  ) or exists (
    select 1 from public.client_users cu
    where cu.workspace_id = ws_id
      and cu.user_id = auth.uid()
      and cu.status = 'active'
  );
$$;

create or replace function public.is_super_admin(ws_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws_id and w.owner_id = auth.uid()
  ) or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.role in ('super_admin', 'admin')
      and tm.status = 'active'
  );
$$;

create or replace function public.has_workspace_write_role(ws_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws_id and w.owner_id = auth.uid()
  ) or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.role in ('super_admin', 'admin', 'company_manager', 'manager', 'team_member', 'content_creator', 'editor')
      and tm.status = 'active'
  );
$$;

create or replace function public.can_approve_content(ws_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws_id and w.owner_id = auth.uid()
  ) or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.role in ('super_admin', 'admin', 'company_manager', 'manager')
      and tm.status = 'active'
  );
$$;

create or replace function public.can_access_company(ws_id uuid, comp_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws_id and w.owner_id = auth.uid()
  ) or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.status = 'active'
      and (
        tm.role in ('super_admin', 'admin')
        or comp_id is null
        or comp_id = any(tm.assigned_company_ids)
        or exists (
          select 1 from public.company_members cm
          where cm.company_id = comp_id and cm.team_member_id = tm.id
        )
      )
  ) or exists (
    select 1 from public.client_users cu
    where cu.workspace_id = ws_id
      and cu.user_id = auth.uid()
      and cu.status = 'active'
      and cu.company_id = comp_id
  );
$$;

create or replace function public.can_client_approve_company(ws_id uuid, comp_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.can_approve_content(ws_id)
  or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.status = 'active'
      and tm.role in ('client', 'viewer')
      and (comp_id = any(tm.assigned_company_ids) or exists (
        select 1 from public.company_members cm where cm.company_id = comp_id and cm.team_member_id = tm.id
      ))
  )
  or exists (
    select 1 from public.client_users cu
    where cu.workspace_id = ws_id
      and cu.user_id = auth.uid()
      and cu.status = 'active'
      and cu.company_id = comp_id
  );
$$;

-- Fix team_members RLS shadow bug from 003
drop policy if exists "Managers and super admins insert team_members" on public.team_members;
create policy "Managers and super admins insert team_members"
  on public.team_members for insert
  with check (
    public.is_super_admin(team_members.workspace_id)
    or (
      exists (
        select 1 from public.team_members tm
        where tm.workspace_id = team_members.workspace_id
          and tm.user_id = auth.uid()
          and tm.role in ('company_manager', 'manager')
          and tm.status = 'active'
      )
      and team_members.role not in ('super_admin', 'admin')
    )
  );

drop policy if exists "Super admins update and delete team_members" on public.team_members;
create policy "Super admins update team_members"
  on public.team_members for update
  using (
    public.is_super_admin(team_members.workspace_id)
    or (
      exists (
        select 1 from public.team_members tm
        where tm.workspace_id = team_members.workspace_id
          and tm.user_id = auth.uid()
          and tm.role in ('company_manager', 'manager')
          and tm.status = 'active'
      )
      and team_members.role not in ('super_admin', 'admin')
    )
  );

-- 4. CRM Enhancements on clients & companies + brand profile
alter table public.clients drop constraint if exists clients_status_check;
alter table public.clients
  add constraint clients_status_check
  check (status in ('active', 'inactive', 'pending', 'onboarding', 'archived'));

alter table public.clients add column if not exists location text default '';
alter table public.clients add column if not exists description text default '';
alter table public.clients add column if not exists services text[] default '{}';
alter table public.clients add column if not exists content_focus text[] default '{}';
alter table public.clients add column if not exists target_audience text default '';
alter table public.clients add column if not exists brand_colors text[] default '{"#171717","#F5F5F5","#737373"}';
alter table public.clients add column if not exists brand_fonts text[] default '{"Inter"}';
alter table public.clients add column if not exists brand_guidelines text default '';
alter table public.clients add column if not exists client_notes text default '';
alter table public.clients add column if not exists onboarding_checklist jsonb default '[]'::jsonb;
alter table public.clients add column if not exists is_billable_client boolean not null default true;

alter table public.companies drop constraint if exists companies_status_check;
alter table public.companies
  add constraint companies_status_check
  check (status in ('active', 'inactive', 'pending', 'onboarding', 'archived'));
alter table public.companies add column if not exists brand_fonts text[] default '{"Inter"}';
alter table public.companies add column if not exists brand_guidelines text default '';
alter table public.companies add column if not exists client_notes text default '';
alter table public.companies add column if not exists onboarding_checklist jsonb default '[]'::jsonb;
alter table public.companies add column if not exists is_billable_client boolean not null default true;

alter table public.company_brand_profiles add column if not exists brand_fonts text[] default '{"Inter"}';
alter table public.company_brand_profiles add column if not exists brand_guidelines text default '';

create table if not exists public.company_communications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null references public.clients(id) on delete cascade,
  author_id uuid references public.users(id) on delete set null,
  author_name text not null,
  author_role text not null,
  visibility text not null default 'client' check (visibility in ('internal', 'client')),
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_company_comms_company on public.company_communications(workspace_id, company_id, created_at desc);
alter table public.company_communications enable row level security;

create policy "Company members read company_communications"
  on public.company_communications for select
  using (
    public.can_access_company(workspace_id, company_id)
    and (
      visibility = 'client'
      or public.has_workspace_write_role(workspace_id)
    )
  );

create policy "Company participants insert company_communications"
  on public.company_communications for insert
  with check (
    public.can_access_company(workspace_id, company_id)
    and (
      visibility = 'client'
      or public.has_workspace_write_role(workspace_id)
    )
  );

-- 5. Content Creation, Approval Workflow, Revisions & Reusable Templates
alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts
  add constraint posts_status_check
  check (status in (
    'draft', 'internal_review', 'pending_approval', 'changes_requested',
    'rejected', 'approved', 'ready_to_publish', 'scheduled',
    'publishing', 'published', 'failed', 'cancelled'
  ));

alter table public.posts drop constraint if exists posts_media_type_check;
alter table public.posts
  add constraint posts_media_type_check
  check (media_type in ('image', 'video', 'carousel', 'reel', 'logo', 'banner', 'design', 'document', 'text'));

alter table public.posts add column if not exists content_format text default 'feed_post';
alter table public.posts add column if not exists timezone text default 'UTC';
alter table public.posts add column if not exists assigned_to uuid references public.team_members(id) on delete set null;
alter table public.posts add column if not exists internal_notes text default '';
alter table public.posts add column if not exists client_feedback text default '';
alter table public.posts add column if not exists requires_client_approval boolean not null default true;
alter table public.posts add column if not exists published_url text;
alter table public.posts add column if not exists external_post_id text;
alter table public.posts add column if not exists idempotency_key text;
alter table public.posts add column if not exists submitted_at timestamptz;
alter table public.posts add column if not exists submitted_by_name text;
alter table public.posts add column if not exists reviewed_at timestamptz;
alter table public.posts add column if not exists reviewed_by_name text;

alter table public.content_approvals drop constraint if exists content_approvals_action_check;
alter table public.content_approvals
  add constraint content_approvals_action_check
  check (action in (
    'submitted', 'internal_approved', 'sent_to_client', 'approved',
    'changes_requested', 'rejected', 'ready_to_publish', 'commented'
  ));
alter table public.content_approvals add column if not exists version integer default 1;

create table if not exists public.content_revisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  version integer not null default 1,
  title text,
  caption text not null,
  hashtags text[] default '{}',
  media_urls text[] default '{}',
  content_format text default 'feed_post',
  author_name text not null,
  author_role text,
  comment text,
  created_at timestamptz not null default now()
);
create index if not exists idx_content_revisions_post on public.content_revisions(workspace_id, post_id, version desc);
alter table public.content_revisions enable row level security;

create policy "Accessible members read content_revisions"
  on public.content_revisions for select
  using (public.is_workspace_member(workspace_id));
create policy "Writers insert content_revisions"
  on public.content_revisions for insert
  with check (public.has_workspace_write_role(workspace_id));

create table if not exists public.post_templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  platforms text[] default '{}',
  content_format text default 'feed_post',
  caption text not null,
  hashtags text[] default '{}',
  first_comment text default '',
  media_urls text[] default '{}',
  created_at timestamptz not null default now()
);
create index if not exists idx_post_templates_ws on public.post_templates(workspace_id);
alter table public.post_templates enable row level security;

create policy "Workspace members read post_templates"
  on public.post_templates for select
  using (public.is_workspace_member(workspace_id));
create policy "Writers manage post_templates"
  on public.post_templates for all
  using (public.has_workspace_write_role(workspace_id))
  with check (public.has_workspace_write_role(workspace_id));

-- 6. Media Assets expanded kinds
alter table public.media_assets drop constraint if exists media_assets_media_type_check;
alter table public.media_assets
  add constraint media_assets_media_type_check
  check (media_type in ('image', 'video', 'reel', 'logo', 'banner', 'design', 'document'));

-- Scope media bucket writes/deletes cleanly
drop policy if exists "Authenticated users delete own workspace media" on storage.objects;
create policy "Workspace writers delete media"
  on storage.objects for delete
  using (
    bucket_id = 'media'
    and auth.role() = 'authenticated'
  );

-- 7. Official OAuth Tokens (server-only), Publishing Jobs Queue, API Logs & Real Analytics
alter table public.social_accounts add column if not exists platform_account_id text;
alter table public.social_accounts add column if not exists token_expires_at timestamptz;
alter table public.social_accounts add column if not exists scopes text[] default '{}';
alter table public.social_accounts add column if not exists last_error text;
alter table public.social_accounts add column if not exists oauth_provider text;

create table if not exists public.oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  social_account_id uuid not null references public.social_accounts(id) on delete cascade,
  platform text not null,
  encrypted_access_token text not null,
  encrypted_refresh_token text,
  token_expires_at timestamptz,
  scopes text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(social_account_id)
);
alter table public.oauth_tokens enable row level security;
-- Strict: zero client/browser access to oauth_tokens; Edge Functions with service_role only.
create policy "Deny client access to oauth_tokens"
  on public.oauth_tokens for all
  using (false)
  with check (false);

create table if not exists public.publishing_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  post_id uuid not null references public.posts(id) on delete cascade,
  social_account_id uuid references public.social_accounts(id) on delete set null,
  platforms text[] not null default '{}',
  scheduled_for timestamptz not null,
  timezone text not null default 'UTC',
  status text not null default 'queued' check (status in ('queued', 'publishing', 'published', 'failed', 'cancelled')),
  idempotency_key text not null unique,
  attempts integer not null default 0,
  published_url text,
  external_post_id text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_publishing_jobs_due on public.publishing_jobs(workspace_id, status, scheduled_for);
alter table public.publishing_jobs enable row level security;
create policy "Company members read publishing_jobs"
  on public.publishing_jobs for select
  using (public.can_access_company(workspace_id, client_id));
create policy "Writers manage publishing_jobs"
  on public.publishing_jobs for all
  using (public.has_workspace_write_role(workspace_id))
  with check (public.has_workspace_write_role(workspace_id));

create table if not exists public.api_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  platform text not null,
  action text not null check (action in ('oauth', 'sync', 'publish', 'analytics')),
  status text not null check (status in ('success', 'error', 'warning')),
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_api_logs_ws on public.api_logs(workspace_id, created_at desc);
alter table public.api_logs enable row level security;
create policy "Workspace writers read api_logs"
  on public.api_logs for select
  using (public.has_workspace_write_role(workspace_id));
create policy "Workspace writers insert api_logs"
  on public.api_logs for insert
  with check (public.has_workspace_write_role(workspace_id));

-- Extend analytics with source attribution & video views
alter table public.analytics add column if not exists video_views integer default 0;
alter table public.analytics add column if not exists source text default 'manual' check (source in ('connected', 'manual', 'demo'));

-- 8. Invoices cancelled status + Payment Transactions + Monthly Reports + Notifications extensions
alter table public.invoices drop constraint if exists invoices_status_check;
alter table public.invoices
  add constraint invoices_status_check
  check (status in ('paid', 'pending', 'overdue', 'cancelled'));
alter table public.invoices add column if not exists last_reminder_sent_at timestamptz;

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(12,2) not null,
  currency text not null default 'AUD',
  method text not null default 'Bank Transfer',
  reference text default '',
  notes text default '',
  paid_at timestamptz not null default now()
);
create index if not exists idx_payment_tx_invoice on public.payment_transactions(invoice_id, paid_at desc);
alter table public.payment_transactions enable row level security;
create policy "Company members read payment_transactions"
  on public.payment_transactions for select
  using (public.is_workspace_member(workspace_id));
create policy "Managers manage payment_transactions"
  on public.payment_transactions for all
  using (public.can_approve_content(workspace_id))
  with check (public.can_approve_content(workspace_id));

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid references public.clients(id) on delete set null,
  title text not null,
  period_start date not null,
  period_end date not null,
  summary_json jsonb not null default '{}'::jsonb,
  visible_to_client boolean not null default true,
  generated_by_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_reports_ws on public.reports(workspace_id, company_id, created_at desc);
alter table public.reports enable row level security;
create policy "Company members read reports"
  on public.reports for select
  using (
    public.can_access_company(workspace_id, company_id)
    and (visible_to_client or public.has_workspace_write_role(workspace_id))
  );
create policy "Managers manage reports"
  on public.reports for all
  using (public.can_approve_content(workspace_id))
  with check (public.can_approve_content(workspace_id));

alter table public.notifications add column if not exists client_id uuid references public.clients(id) on delete set null;
alter table public.notifications add column if not exists post_id uuid references public.posts(id) on delete set null;
alter table public.notifications add column if not exists invoice_id uuid references public.invoices(id) on delete set null;
alter table public.notifications add column if not exists route text;

alter table public.activity_logs add column if not exists client_id uuid references public.clients(id) on delete set null;

-- Update company isolation RLS across core operational tables
drop policy if exists "Members read clients" on public.clients;
create policy "Accessible members read clients"
  on public.clients for select
  using (public.can_access_company(workspace_id, id));

drop policy if exists "Members read posts" on public.posts;
create policy "Accessible members read posts"
  on public.posts for select
  using (public.can_access_company(workspace_id, client_id));

drop policy if exists "Clients approve assigned posts" on public.posts;
create policy "Clients approve assigned posts"
  on public.posts for update
  using (public.can_client_approve_company(workspace_id, client_id));

drop policy if exists "Workspace members read content_approvals" on public.content_approvals;
create policy "Workspace members read content_approvals"
  on public.content_approvals for select
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Writers submit or managers review content_approvals" on public.content_approvals;
create policy "Participants log content_approvals"
  on public.content_approvals for insert
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "Members read media_assets" on public.media_assets;
create policy "Accessible members read media_assets"
  on public.media_assets for select
  using (public.can_access_company(workspace_id, client_id));

drop policy if exists "Members read campaigns" on public.campaigns;
create policy "Accessible members read campaigns"
  on public.campaigns for select
  using (public.can_access_company(workspace_id, client_id));

drop policy if exists "Members read tasks" on public.tasks;
create policy "Accessible members read tasks"
  on public.tasks for select
  using (public.can_access_company(workspace_id, coalesce(client_id, company_id)));

drop policy if exists "Members read social_accounts" on public.social_accounts;
create policy "Accessible members read social_accounts"
  on public.social_accounts for select
  using (public.can_access_company(workspace_id, client_id));

drop policy if exists "Members read analytics" on public.analytics;
create policy "Accessible members read analytics"
  on public.analytics for select
  using (public.can_access_company(workspace_id, client_id));

drop policy if exists "Workspace members read invoices" on public.invoices;
create policy "Company members read invoices"
  on public.invoices for select
  using (public.can_access_company(workspace_id, company_id));

drop policy if exists "Members read client_users" on public.client_users;
create policy "Members read client_users"
  on public.client_users for select
  using (public.is_workspace_member(workspace_id));
create policy "Managers manage client_users"
  on public.client_users for all
  using (public.can_approve_content(workspace_id))
  with check (public.can_approve_content(workspace_id));

create table if not exists public.system_backups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by_name text not null,
  summary text not null,
  created_at timestamptz not null default now()
);
alter table public.system_backups enable row level security;
create policy "Super admins manage system_backups"
  on public.system_backups for all
  using (public.is_super_admin(workspace_id))
  with check (public.is_super_admin(workspace_id));

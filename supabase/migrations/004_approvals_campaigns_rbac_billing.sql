-- PLANNER Migration 004: Content Approvals, Campaigns Extensions, Media Types, Client Manager & Optional Billing
-- Run after 003_super_admin_rbac_support.sql

-- 1. WORKSPACES: OPTIONAL BILLING TOGGLE
alter table public.workspaces
  add column if not exists enable_billing boolean not null default false;

-- 2. COMPANIES / CLIENTS: ASSIGNED MANAGER
alter table public.clients
  add column if not exists manager_id uuid references public.team_members(id) on delete set null;

alter table public.companies
  add column if not exists manager_id uuid references public.team_members(id) on delete set null;

-- 3. POSTS: EXTEND STATUSES & APPROVAL TRACKING COLUMNS
alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts
  add constraint posts_status_check
  check (status in (
    'draft',
    'pending_approval',
    'changes_requested',
    'approved',
    'scheduled',
    'published',
    'failed'
  ));

alter table public.posts
  add column if not exists submitted_for_approval_at timestamptz,
  add column if not exists submitted_by text,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by text,
  add column if not exists approval_comment text;

-- 4. CONTENT APPROVAL AUDIT HISTORY TABLE
create table if not exists public.content_approvals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  actor_name text not null,
  actor_role text not null,
  action text not null check (action in ('submitted', 'approved', 'changes_requested')),
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists idx_content_approvals_post
  on public.content_approvals(workspace_id, post_id, created_at desc);

alter table public.content_approvals enable row level security;

create policy "Workspace members read content_approvals"
  on public.content_approvals for select
  using (public.is_workspace_member(workspace_id));

create policy "Writers insert content_approvals"
  on public.content_approvals for insert
  with check (public.has_workspace_write_role(workspace_id));

-- Enforce manager/super_admin role for approval decisions on content_approvals
create or replace function public.can_approve_content(ws_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = ws_id and w.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.status = 'active'
      and tm.role in ('super_admin', 'company_manager')
  );
$$;

drop policy if exists "Writers insert content_approvals" on public.content_approvals;
create policy "Writers submit or managers review content_approvals"
  on public.content_approvals for insert
  with check (
    (action = 'submitted' and public.has_workspace_write_role(workspace_id))
    or (action in ('approved', 'changes_requested') and public.can_approve_content(workspace_id))
  );

-- 5. CAMPAIGNS: DESCRIPTION & ASSIGNED TEAM MEMBERS
alter table public.campaigns
  add column if not exists description text default '',
  add column if not exists assigned_member_ids uuid[] not null default '{}';

-- 6. MEDIA ASSETS: EXTEND TYPES FOR REELS, CREATIVE DESIGNS, DOCUMENTS
alter table public.media_assets drop constraint if exists media_assets_media_type_check;
alter table public.media_assets
  add constraint media_assets_media_type_check
  check (media_type in ('image', 'video', 'reel', 'design', 'document'));

-- 7. OPTIONAL BILLING & INVOICES TABLE
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  invoice_number text not null,
  amount numeric(12, 2) not null default 0,
  currency text not null default 'AUD',
  status text not null check (status in ('paid', 'pending', 'overdue')) default 'pending',
  issue_date date not null default current_date,
  due_date date not null,
  notes text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_invoices_workspace on public.invoices(workspace_id, status);

alter table public.invoices enable row level security;

create policy "Workspace members read invoices"
  on public.invoices for select
  using (public.is_workspace_member(workspace_id));

create policy "Managers and super admins manage invoices"
  on public.invoices for all
  using (public.can_approve_content(workspace_id));

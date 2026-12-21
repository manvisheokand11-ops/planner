-- SOCIALFLOW Complete PostgreSQL Schema & Row Level Security
-- Run this migration in your Supabase SQL Editor or via `supabase db push`

create extension if not exists "pgcrypto";

-- 1. USERS / PROFILES
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  avatar_url text,
  job_title text default 'Agency Strategist',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. WORKSPACES
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references public.users(id) on delete cascade,
  plan text not null default 'Studio Pro',
  created_at timestamptz not null default now()
);

-- 3. TEAM MEMBERS (Workspace membership & RBAC)
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  full_name text not null,
  email text not null,
  role text not null check (role in ('admin', 'manager', 'editor', 'viewer')) default 'editor',
  avatar_url text,
  status text not null check (status in ('active', 'invited')) default 'invited',
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

-- Helper function for RLS workspace checks
create or replace function public.is_workspace_member(ws_id uuid)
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
  );
$$;

create or replace function public.has_workspace_write_role(ws_id uuid)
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
      and tm.role in ('admin', 'manager', 'editor')
  );
$$;

-- 4. CLIENTS
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  logo_url text,
  industry text not null default 'Lifestyle & Retail',
  contact_name text not null default '',
  contact_email text not null default '',
  contact_phone text,
  website text,
  brand_voice text,
  status text not null check (status in ('active', 'onboarding', 'archived')) default 'active',
  created_at timestamptz not null default now()
);

-- 5. SOCIAL ACCOUNTS
create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  platform text not null check (platform in ('instagram', 'facebook', 'linkedin', 'x', 'pinterest', 'tiktok', 'youtube')),
  account_name text not null,
  handle text not null,
  avatar_url text,
  followers_count integer not null default 0,
  connection_status text not null check (connection_status in ('connected', 'disconnected', 'expired', 'demo')) default 'disconnected',
  oauth_configured boolean not null default false,
  messaging_supported boolean not null default false,
  external_account_id text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. CAMPAIGNS
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  objective text not null,
  platforms text[] not null default '{}',
  budget numeric(12, 2) not null default 0,
  currency text not null default 'USD',
  start_date date not null,
  end_date date not null,
  target_audience text not null default '',
  status text not null check (status in ('planned', 'active', 'paused', 'completed')) default 'planned',
  is_demo boolean not null default false,
  metrics jsonb not null default '{"reach":0,"impressions":0,"clicks":0,"conversions":0,"engagement_rate":0}'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. POSTS & SCHEDULED POSTS
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  title text,
  caption text not null default '',
  first_comment text,
  hashtags text[] not null default '{}',
  platforms text[] not null default '{}',
  media_urls text[] not null default '{}',
  media_type text not null check (media_type in ('image', 'video', 'carousel', 'text')) default 'text',
  status text not null check (status in ('draft', 'scheduled', 'published', 'failed')) default 'draft',
  scheduled_at timestamptz,
  published_at timestamptz,
  author_id uuid references public.users(id) on delete set null,
  is_demo boolean not null default false,
  metrics jsonb not null default '{"reach":0,"impressions":0,"likes":0,"comments":0,"shares":0,"saves":0}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  social_account_id uuid references public.social_accounts(id) on delete set null,
  scheduled_for timestamptz not null,
  publish_status text not null check (publish_status in ('queued', 'published', 'failed', 'cancelled')) default 'queued',
  error_message text,
  created_at timestamptz not null default now()
);

-- 8. CONTENT LIBRARY (FOLDERS, MEDIA ASSETS, SAVED CAPTIONS, HASHTAG COLLECTIONS)
create table if not exists public.media_folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  folder_id uuid references public.media_folders(id) on delete set null,
  name text not null,
  file_url text not null,
  storage_path text,
  media_type text not null check (media_type in ('image', 'video')),
  mime_type text not null,
  file_size bigint not null default 0,
  width integer,
  height integer,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.saved_captions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  title text not null,
  content text not null,
  platform text,
  category text not null default 'General',
  created_at timestamptz not null default now()
);

create table if not exists public.hashtag_collections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  hashtags text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 9. ANALYTICS
create table if not exists public.analytics (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  social_account_id uuid references public.social_accounts(id) on delete cascade,
  platform text not null,
  metric_date date not null,
  followers integer not null default 0,
  reach integer not null default 0,
  impressions integer not null default 0,
  engagement_rate numeric(6, 2) not null default 0,
  likes integer not null default 0,
  comments integer not null default 0,
  shares integer not null default 0,
  saves integer not null default 0,
  profile_visits integer not null default 0,
  link_clicks integer not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10. SOCIAL INBOX (CONVERSATIONS & MESSAGES)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  social_account_id uuid references public.social_accounts(id) on delete set null,
  platform text not null,
  type text not null check (type in ('dm', 'comment')) default 'comment',
  contact_name text not null,
  contact_handle text not null,
  contact_avatar text,
  last_message_preview text not null default '',
  unread_count integer not null default 0,
  assigned_to uuid references public.team_members(id) on delete set null,
  status text not null check (status in ('open', 'resolved')) default 'open',
  is_demo boolean not null default false,
  api_messaging_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_type text not null check (sender_type in ('contact', 'team', 'internal_note')),
  sender_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

-- 11. TASKS, NOTIFICATIONS & ACTIVITY LOGS
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  title text not null,
  description text,
  assigned_to uuid references public.team_members(id) on delete set null,
  due_date date,
  priority text not null check (priority in ('low', 'medium', 'high')) default 'medium',
  status text not null check (status in ('todo', 'in_progress', 'review', 'done')) default 'todo',
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  title text not null,
  description text not null,
  type text not null check (type in ('info', 'success', 'warning', 'error')) default 'info',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_name text not null,
  action text not null,
  entity_type text not null,
  entity_label text not null,
  created_at timestamptz not null default now()
);

-- INDEXES
create index if not exists idx_clients_workspace on public.clients(workspace_id);
create index if not exists idx_social_accounts_workspace on public.social_accounts(workspace_id);
create index if not exists idx_posts_workspace_scheduled on public.posts(workspace_id, scheduled_at);
create index if not exists idx_scheduled_posts_workspace on public.scheduled_posts(workspace_id, scheduled_for);
create index if not exists idx_media_assets_workspace on public.media_assets(workspace_id, folder_id);
create index if not exists idx_campaigns_workspace on public.campaigns(workspace_id);
create index if not exists idx_analytics_workspace_date on public.analytics(workspace_id, metric_date);
create index if not exists idx_conversations_workspace on public.conversations(workspace_id, status);
create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at);
create index if not exists idx_tasks_workspace on public.tasks(workspace_id);
create index if not exists idx_notifications_workspace on public.notifications(workspace_id, read);

-- ENABLE RLS ON ALL TABLES
alter table public.users enable row level security;
alter table public.workspaces enable row level security;
alter table public.team_members enable row level security;
alter table public.clients enable row level security;
alter table public.social_accounts enable row level security;
alter table public.campaigns enable row level security;
alter table public.posts enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.media_folders enable row level security;
alter table public.media_assets enable row level security;
alter table public.saved_captions enable row level security;
alter table public.hashtag_collections enable row level security;
alter table public.analytics enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.tasks enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- RLS POLICIES
create policy "Users can view own profile" on public.users for select using (auth.uid() = id);
create policy "Users can update own profile" on public.users for update using (auth.uid() = id);

create policy "Members view workspaces" on public.workspaces for select using (public.is_workspace_member(id));
create policy "Owners create workspaces" on public.workspaces for insert with check (auth.uid() = owner_id);
create policy "Owners update workspaces" on public.workspaces for update using (auth.uid() = owner_id);
create policy "Owners delete workspaces" on public.workspaces for delete using (auth.uid() = owner_id);

-- Macro pattern for workspace-scoped tables
create policy "Members read team_members" on public.team_members for select using (public.is_workspace_member(workspace_id));
create policy "Admins manage team_members" on public.team_members for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read clients" on public.clients for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage clients" on public.clients for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read social_accounts" on public.social_accounts for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage social_accounts" on public.social_accounts for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read campaigns" on public.campaigns for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage campaigns" on public.campaigns for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read posts" on public.posts for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage posts" on public.posts for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read scheduled_posts" on public.scheduled_posts for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage scheduled_posts" on public.scheduled_posts for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read media_folders" on public.media_folders for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage media_folders" on public.media_folders for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read media_assets" on public.media_assets for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage media_assets" on public.media_assets for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read saved_captions" on public.saved_captions for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage saved_captions" on public.saved_captions for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read hashtag_collections" on public.hashtag_collections for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage hashtag_collections" on public.hashtag_collections for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read analytics" on public.analytics for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage analytics" on public.analytics for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read conversations" on public.conversations for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage conversations" on public.conversations for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read messages" on public.messages for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage messages" on public.messages for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read tasks" on public.tasks for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage tasks" on public.tasks for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read notifications" on public.notifications for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage notifications" on public.notifications for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read activity_logs" on public.activity_logs for select using (public.is_workspace_member(workspace_id));
create policy "Writers insert activity_logs" on public.activity_logs for insert with check (public.has_workspace_write_role(workspace_id));

-- AUTO-PROVISION USER PROFILE & DEFAULT WORKSPACE ON SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_ws_id uuid;
  display_name text;
begin
  display_name := coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1));

  insert into public.users (id, email, full_name)
  values (new.id, new.email, display_name)
  on conflict (id) do nothing;

  insert into public.workspaces (name, slug, owner_id, plan)
  values (
    display_name || '''s Studio',
    'studio-' || substr(new.id::text, 1, 8),
    new.id,
    'Studio Pro'
  )
  returning id into new_ws_id;

  insert into public.team_members (workspace_id, user_id, full_name, email, role, status, last_active_at)
  values (new_ws_id, new.id, display_name, new.email, 'admin', 'active', now());

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- SUPABASE STORAGE BUCKET FOR MEDIA LIBRARY
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

create policy "Authenticated users upload media"
on storage.objects for insert
to authenticated
with check (bucket_id = 'media');

create policy "Public read media"
on storage.objects for select
using (bucket_id = 'media');

create policy "Authenticated users delete own workspace media"
on storage.objects for delete
to authenticated
using (bucket_id = 'media');

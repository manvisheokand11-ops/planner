-- SOCIALFLOW Migration 002: Multi-Company Management, AI Marketing Assistant & Team Task Collaboration
-- Run after 001_initial_schema.sql

-- 1. COMPANIES & BRAND PROFILES
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  logo_url text,
  industry text not null default '',
  location text,
  description text,
  website text,
  target_audience text,
  services text[] not null default '{}',
  content_focus text[] not null default '{}',
  brand_colors text[] not null default '{}',
  preferred_tone text,
  status text not null check (status in ('active', 'onboarding', 'archived')) default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.company_brand_profiles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  industry text not null default '',
  location text,
  description text,
  services text[] not null default '{}',
  content_focus text[] not null default '{}',
  target_audience text,
  preferred_tone text,
  brand_colors text[] not null default '{}',
  ai_system_instructions text,
  compliance_rules text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- Update team_members roles and statuses for Content Creator & Deactivated
alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members
  add constraint team_members_role_check
  check (role in ('admin', 'manager', 'editor', 'content_creator', 'viewer'));

alter table public.team_members drop constraint if exists team_members_status_check;
alter table public.team_members
  add constraint team_members_status_check
  check (status in ('active', 'invited', 'deactivated'));

alter table public.team_members
  add column if not exists assigned_company_ids uuid[] not null default '{}';

create table if not exists public.company_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  team_member_id uuid not null references public.team_members(id) on delete cascade,
  role text not null check (role in ('admin', 'manager', 'content_creator', 'viewer')) default 'content_creator',
  created_at timestamptz not null default now(),
  unique (company_id, team_member_id)
);

-- Link existing tables cleanly to companies via company_id while preserving client_id
alter table public.posts add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.scheduled_posts add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.social_accounts add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.campaigns add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.media_assets add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.analytics add column if not exists company_id uuid references public.companies(id) on delete set null;

-- 2. AI MARKETING ASSISTANT TABLES
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  title text not null default 'New Strategy Session',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  quick_action text,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_content_ideas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  title text not null,
  content text not null,
  category text not null default 'Idea',
  platform text,
  created_at timestamptz not null default now()
);

-- 3. EXTENDED TASK MANAGEMENT & COLLABORATION TABLES
alter table public.tasks drop constraint if exists tasks_priority_check;
alter table public.tasks
  add constraint tasks_priority_check
  check (priority in ('low', 'medium', 'high', 'urgent'));

alter table public.tasks add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.tasks add column if not exists assigned_by uuid references public.team_members(id) on delete set null;
alter table public.tasks add column if not exists start_date date;

create table if not exists public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  team_member_id uuid not null references public.team_members(id) on delete cascade,
  assigned_by uuid references public.team_members(id) on delete set null,
  assigned_at timestamptz not null default now(),
  unique (task_id, team_member_id)
);

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid references public.users(id) on delete set null,
  author_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  name text not null,
  url text not null,
  mime_type text,
  file_size bigint,
  created_at timestamptz not null default now()
);

create table if not exists public.task_activity (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  actor_name text not null,
  action text not null,
  created_at timestamptz not null default now()
);

alter table public.notifications add column if not exists company_id uuid references public.companies(id) on delete set null;
alter table public.notifications add column if not exists task_id uuid references public.tasks(id) on delete set null;

-- INDEXES
create index if not exists idx_companies_workspace on public.companies(workspace_id);
create index if not exists idx_company_members_company on public.company_members(company_id);
create index if not exists idx_ai_conversations_company on public.ai_conversations(workspace_id, company_id);
create index if not exists idx_ai_messages_conv on public.ai_messages(conversation_id, created_at);
create index if not exists idx_saved_ideas_company on public.saved_content_ideas(workspace_id, company_id);
create index if not exists idx_tasks_company_due on public.tasks(workspace_id, company_id, due_date);
create index if not exists idx_task_comments_task on public.task_comments(task_id, created_at);
create index if not exists idx_task_attachments_task on public.task_attachments(task_id);
create index if not exists idx_task_activity_task on public.task_activity(task_id, created_at);

-- ENABLE RLS
alter table public.companies enable row level security;
alter table public.company_brand_profiles enable row level security;
alter table public.company_members enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.saved_content_ideas enable row level security;
alter table public.task_assignments enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_attachments enable row level security;
alter table public.task_activity enable row level security;

-- Helper check respecting company-level assignment + workspace role
create or replace function public.can_access_company(ws_id uuid, comp_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws_id and w.owner_id = auth.uid()
  )
  or exists (
    select 1 from public.team_members tm
    where tm.workspace_id = ws_id
      and tm.user_id = auth.uid()
      and tm.status = 'active'
      and (
        tm.role = 'admin'
        or comp_id is null
        or comp_id = any(tm.assigned_company_ids)
        or exists (
          select 1 from public.company_members cm
          where cm.company_id = comp_id and cm.team_member_id = tm.id
        )
      )
  );
$$;

-- RLS POLICIES
create policy "Members read companies" on public.companies for select using (public.can_access_company(workspace_id, id));
create policy "Writers manage companies" on public.companies for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read company_brand_profiles" on public.company_brand_profiles for select using (public.can_access_company(workspace_id, company_id));
create policy "Writers manage company_brand_profiles" on public.company_brand_profiles for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read company_members" on public.company_members for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage company_members" on public.company_members for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read ai_conversations" on public.ai_conversations for select using (public.can_access_company(workspace_id, company_id));
create policy "Writers manage ai_conversations" on public.ai_conversations for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read ai_messages" on public.ai_messages for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage ai_messages" on public.ai_messages for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read saved_content_ideas" on public.saved_content_ideas for select using (public.can_access_company(workspace_id, company_id));
create policy "Writers manage saved_content_ideas" on public.saved_content_ideas for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read task_assignments" on public.task_assignments for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage task_assignments" on public.task_assignments for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read task_comments" on public.task_comments for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage task_comments" on public.task_comments for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read task_attachments" on public.task_attachments for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage task_attachments" on public.task_attachments for all using (public.has_workspace_write_role(workspace_id));

create policy "Members read task_activity" on public.task_activity for select using (public.is_workspace_member(workspace_id));
create policy "Writers manage task_activity" on public.task_activity for all using (public.has_workspace_write_role(workspace_id));

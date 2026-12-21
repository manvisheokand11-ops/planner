-- SOCIALFLOW Migration 003: Super Admin Portal, RBAC Enforcement, Support Centre & Announcements
-- Run after 002_multi_company_ai_tasks.sql

-- 1. UPDATE TEAM MEMBER ROLES TO SUPER_ADMIN, COMPANY_MANAGER, CONTENT_CREATOR, VIEWER
alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members
  add constraint team_members_role_check
  check (role in ('super_admin', 'admin', 'company_manager', 'manager', 'content_creator', 'editor', 'viewer'));

-- Migrate existing legacy role names cleanly without breaking records
update public.team_members set role = 'super_admin' where role = 'admin';
update public.team_members set role = 'company_manager' where role = 'manager';
update public.team_members set role = 'content_creator' where role = 'editor';

-- 2. SUPER ADMIN & ROLE HELPER FUNCTIONS
create or replace function public.is_super_admin(ws_id uuid)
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
      and tm.role = 'super_admin'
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
      and tm.role in ('super_admin', 'company_manager', 'content_creator')
  );
$$;

-- Restrict Super Admin role grants/revocations to Super Admins only
drop policy if exists "Admins manage team_members" on public.team_members;
create policy "Managers and super admins insert team_members"
  on public.team_members for insert
  with check (
    public.is_super_admin(workspace_id)
    or (
      role <> 'super_admin'
      and exists (
        select 1 from public.team_members tm
        where tm.workspace_id = workspace_id
          and tm.user_id = auth.uid()
          and tm.status = 'active'
          and tm.role = 'company_manager'
      )
    )
  );

create policy "Super admins update and delete team_members"
  on public.team_members for update
  using (
    public.is_super_admin(workspace_id)
    or (
      role <> 'super_admin'
      and exists (
        select 1 from public.team_members tm
        where tm.workspace_id = workspace_id
          and tm.user_id = auth.uid()
          and tm.status = 'active'
          and tm.role = 'company_manager'
      )
    )
  );

create policy "Super admins delete team_members"
  on public.team_members for delete
  using (public.is_super_admin(workspace_id));

-- 3. SUPPORT CENTRE TABLE
create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  submitted_by_id uuid references public.team_members(id) on delete set null,
  submitted_by_name text not null,
  subject text not null,
  description text not null,
  priority text not null check (priority in ('low', 'medium', 'high', 'urgent')) default 'medium',
  status text not null check (status in ('open', 'in_progress', 'resolved')) default 'open',
  admin_response text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. ANNOUNCEMENTS TABLE
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  title text not null,
  message text not null,
  priority text not null check (priority in ('low', 'medium', 'high', 'urgent')) default 'medium',
  created_by_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_requests_workspace on public.support_requests(workspace_id, status);
create index if not exists idx_announcements_workspace on public.announcements(workspace_id, company_id);

alter table public.support_requests enable row level security;
alter table public.announcements enable row level security;

create policy "Members read support_requests"
  on public.support_requests for select
  using (public.is_workspace_member(workspace_id));

create policy "Members create support_requests"
  on public.support_requests for insert
  with check (public.is_workspace_member(workspace_id));

create policy "Super admins manage support_requests"
  on public.support_requests for update
  using (public.is_super_admin(workspace_id));

create policy "Members read announcements"
  on public.announcements for select
  using (public.can_access_company(workspace_id, company_id));

create policy "Super admins manage announcements"
  on public.announcements for all
  using (public.is_super_admin(workspace_id));

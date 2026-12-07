-- Webloom's first application schema. Every exposed table is locked to
-- authenticated workspace membership; no client delete permissions are granted.

create schema webloom_private;
revoke all on schema webloom_private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  description text not null default '',
  status text not null default 'inbox' check (status in ('inbox', 'in_progress', 'done')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  due_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  company text not null default '',
  email text not null default '',
  stage text not null default 'new' check (stage in ('new', 'qualified', 'discovery', 'proposal', 'won', 'lost')),
  source text not null default '',
  notes text not null default '',
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  action_type text not null check (action_type in ('outbound_email', 'social_post', 'crm_update', 'automation_action', 'other')),
  title text not null check (char_length(title) between 1 and 180),
  summary text not null default '',
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_by uuid not null references auth.users (id) on delete restrict,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint approval_review_state check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status in ('approved', 'rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  event_type text not null check (char_length(event_type) between 1 and 80),
  entity_type text not null check (entity_type in ('task', 'lead', 'approval')),
  entity_id uuid not null,
  summary text not null check (char_length(summary) between 1 and 240),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index workspace_members_user_idx on public.workspace_members (user_id, workspace_id);
create index tasks_workspace_status_created_idx on public.tasks (workspace_id, status, created_at desc);
create index leads_workspace_stage_created_idx on public.leads (workspace_id, stage, created_at desc);
create index approval_requests_workspace_status_created_idx on public.approval_requests (workspace_id, status, created_at desc);
create index activity_events_workspace_created_idx on public.activity_events (workspace_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.tasks enable row level security;
alter table public.leads enable row level security;
alter table public.approval_requests enable row level security;
alter table public.activity_events enable row level security;

revoke all on table public.profiles, public.workspaces, public.workspace_members,
  public.tasks, public.leads, public.approval_requests, public.activity_events
  from public, anon, authenticated;

grant usage on schema public to authenticated;
grant select, update (display_name) on public.profiles to authenticated;
grant select on public.workspaces, public.workspace_members to authenticated;
grant select on public.tasks, public.leads, public.approval_requests, public.activity_events to authenticated;
grant insert (workspace_id, title, description, status, priority, due_at, created_by)
  on public.tasks to authenticated;
grant update (title, description, status, priority, due_at)
  on public.tasks to authenticated;
grant insert (workspace_id, name, company, email, stage, source, notes, created_by)
  on public.leads to authenticated;
grant update (name, company, email, stage, source, notes)
  on public.leads to authenticated;
grant insert (workspace_id, action_type, title, summary, payload, requested_by)
  on public.approval_requests to authenticated;
grant update (status) on public.approval_requests to authenticated;

create policy profiles_select_self on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy workspaces_select_member on public.workspaces
  for select to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = workspaces.id and wm.user_id = (select auth.uid())
  ));

create policy workspace_members_select_self on public.workspace_members
  for select to authenticated using (user_id = (select auth.uid()));

create policy tasks_select_member on public.tasks
  for select to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = tasks.workspace_id and wm.user_id = (select auth.uid())
  ));
create policy tasks_insert_member on public.tasks
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = tasks.workspace_id and wm.user_id = (select auth.uid())
    )
  );
create policy tasks_update_member on public.tasks
  for update to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = tasks.workspace_id and wm.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = tasks.workspace_id and wm.user_id = (select auth.uid())
  ));

create policy leads_select_member on public.leads
  for select to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = leads.workspace_id and wm.user_id = (select auth.uid())
  ));
create policy leads_insert_member on public.leads
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = leads.workspace_id and wm.user_id = (select auth.uid())
    )
  );
create policy leads_update_member on public.leads
  for update to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = leads.workspace_id and wm.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = leads.workspace_id and wm.user_id = (select auth.uid())
  ));

create policy approvals_select_member on public.approval_requests
  for select to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = approval_requests.workspace_id and wm.user_id = (select auth.uid())
  ));
create policy approvals_insert_member on public.approval_requests
  for insert to authenticated
  with check (
    requested_by = (select auth.uid())
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = approval_requests.workspace_id and wm.user_id = (select auth.uid())
    )
  );
create policy approvals_review_pending on public.approval_requests
  for update to authenticated
  using (
    status = 'pending'
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = approval_requests.workspace_id and wm.user_id = (select auth.uid())
    )
  )
  with check (
    status in ('approved', 'rejected')
    and reviewed_by = (select auth.uid())
    and reviewed_at is not null
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = approval_requests.workspace_id and wm.user_id = (select auth.uid())
    )
  );

create policy activity_select_member on public.activity_events
  for select to authenticated
  using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = activity_events.workspace_id and wm.user_id = (select auth.uid())
  ));

create function webloom_private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function webloom_private.touch_updated_at();
create trigger tasks_touch_updated_at before update on public.tasks
  for each row execute function webloom_private.touch_updated_at();
create trigger leads_touch_updated_at before update on public.leads
  for each row execute function webloom_private.touch_updated_at();
create trigger approvals_touch_updated_at before update on public.approval_requests
  for each row execute function webloom_private.touch_updated_at();

create function webloom_private.bootstrap_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
  v_workspace_name text;
  v_workspace_id uuid;
begin
  v_display_name := left(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Webloom user'
  ), 80);
  v_workspace_name := left(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'workspace_name'), ''),
    v_display_name || '''s workspace'
  ), 120);

  insert into public.profiles (id, display_name)
  values (new.id, v_display_name)
  on conflict (id) do nothing;

  insert into public.workspaces (name, created_by)
  values (v_workspace_name, new.id)
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, new.id, 'owner');

  return new;
end;
$$;
revoke all on function webloom_private.bootstrap_new_user() from public, anon, authenticated;
create trigger webloom_bootstrap_workspace_after_signup
  after insert on auth.users
  for each row execute function webloom_private.bootstrap_new_user();

create function webloom_private.enforce_approval_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'pending' or new.status not in ('approved', 'rejected') then
    raise exception 'Only pending approval requests can be reviewed';
  end if;
  if (select auth.uid()) is null then
    raise exception 'An authenticated reviewer is required';
  end if;
  new.reviewed_by := (select auth.uid());
  new.reviewed_at := now();
  return new;
end;
$$;
revoke all on function webloom_private.enforce_approval_review() from public, anon, authenticated;
create trigger approvals_enforce_review before update on public.approval_requests
  for each row execute function webloom_private.enforce_approval_review();

create function webloom_private.capture_workspace_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new jsonb := to_jsonb(new);
  v_old jsonb;
  v_entity_type text := case tg_table_name
    when 'tasks' then 'task'
    when 'leads' then 'lead'
    else 'approval'
  end;
  v_event_type text;
  v_subject text;
  v_summary text;
  v_metadata jsonb := '{}'::jsonb;
begin
  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
  end if;

  if tg_table_name = 'tasks' then
    v_subject := left(coalesce(v_new ->> 'title', 'task'), 180);
    if tg_op = 'INSERT' then
      v_event_type := 'task.created';
      v_summary := 'Created task: ' || v_subject;
    else
      if (v_new - 'updated_at') = (v_old - 'updated_at') then return new; end if;
      v_event_type := 'task.updated';
      v_summary := 'Updated task: ' || v_subject;
      if v_new ->> 'status' is distinct from v_old ->> 'status' then
        v_metadata := jsonb_build_object('status', v_new ->> 'status');
      end if;
    end if;
  elsif tg_table_name = 'leads' then
    v_subject := left(coalesce(v_new ->> 'name', 'lead'), 160);
    if tg_op = 'INSERT' then
      v_event_type := 'lead.created';
      v_summary := 'Added lead: ' || v_subject;
    else
      if (v_new - 'updated_at') = (v_old - 'updated_at') then return new; end if;
      v_event_type := 'lead.updated';
      v_summary := 'Updated lead: ' || v_subject;
      if v_new ->> 'stage' is distinct from v_old ->> 'stage' then
        v_metadata := jsonb_build_object('stage', v_new ->> 'stage');
      end if;
    end if;
  else
    v_subject := left(coalesce(v_new ->> 'title', 'approval request'), 180);
    if tg_op = 'INSERT' then
      v_event_type := 'approval.created';
      v_summary := 'Requested approval: ' || v_subject;
    else
      if v_new ->> 'status' is not distinct from v_old ->> 'status' then return new; end if;
      v_event_type := 'approval.reviewed';
      v_summary := 'Approval ' || coalesce(v_new ->> 'status', 'updated') || ': ' || v_subject;
      v_metadata := jsonb_build_object('status', v_new ->> 'status');
    end if;
  end if;

  insert into public.activity_events (
    workspace_id, actor_id, event_type, entity_type, entity_id, summary, metadata
  ) values (
    (v_new ->> 'workspace_id')::uuid,
    (select auth.uid()),
    v_event_type,
    v_entity_type,
    (v_new ->> 'id')::uuid,
    left(v_summary, 240),
    v_metadata
  );
  return new;
end;
$$;
revoke all on function webloom_private.capture_workspace_activity() from public, anon, authenticated;

create trigger tasks_capture_activity after insert or update on public.tasks
  for each row execute function webloom_private.capture_workspace_activity();
create trigger leads_capture_activity after insert or update on public.leads
  for each row execute function webloom_private.capture_workspace_activity();
create trigger approvals_capture_activity after insert or update on public.approval_requests
  for each row execute function webloom_private.capture_workspace_activity();

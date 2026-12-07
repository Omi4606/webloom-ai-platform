-- Outbound-only Windows worker pairing, a narrow draft-job queue, and health history.
-- Worker credentials are stored only as hashes in tables with no client grants.

create table public.laptop_workers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  status text not null default 'offline' check (status in ('online', 'offline', 'revoked')),
  worker_version text not null default '0.1.0',
  model_name text not null default '',
  last_seen_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.worker_pairings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  code_hash text not null unique check (char_length(code_hash) = 64),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.worker_sessions (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.laptop_workers(id) on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.worker_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete restrict,
  worker_id uuid references public.laptop_workers(id) on delete set null,
  job_type text not null check (job_type = 'draft_task_plan'),
  input jsonb not null check (
    jsonb_typeof(input) = 'object'
    and char_length(coalesce(input ->> 'title', '')) between 1 and 180
    and char_length(coalesce(input ->> 'description', '')) <= 2000
  ),
  status text not null default 'queued' check (status in ('queued', 'running', 'completed', 'failed')),
  result_text text not null default '' check (char_length(result_text) <= 20000),
  error_text text not null default '' check (char_length(error_text) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.worker_activity (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  worker_id uuid references public.laptop_workers(id) on delete set null,
  job_id uuid references public.worker_jobs(id) on delete set null,
  event_type text not null check (event_type in ('worker.paired', 'worker.heartbeat', 'worker.revoked', 'job.claimed', 'job.completed', 'job.failed')),
  summary text not null check (char_length(summary) between 1 and 240),
  created_at timestamptz not null default now()
);

create index laptop_workers_workspace_idx on public.laptop_workers(workspace_id, created_at desc);
create index worker_pairings_expiry_idx on public.worker_pairings(expires_at) where claimed_at is null;
create index worker_sessions_worker_idx on public.worker_sessions(worker_id) where revoked_at is null;
create index worker_jobs_queue_idx on public.worker_jobs(workspace_id, created_at) where status = 'queued';
create index worker_jobs_workspace_idx on public.worker_jobs(workspace_id, created_at desc);
create index worker_activity_workspace_idx on public.worker_activity(workspace_id, created_at desc);

alter table public.laptop_workers enable row level security;
alter table public.worker_pairings enable row level security;
alter table public.worker_sessions enable row level security;
alter table public.worker_jobs enable row level security;
alter table public.worker_activity enable row level security;

revoke all on table public.laptop_workers, public.worker_pairings, public.worker_sessions,
  public.worker_jobs, public.worker_activity from public, anon, authenticated;

grant select (id, workspace_id, label, status, worker_version, model_name, last_seen_at, created_at)
  on public.laptop_workers to authenticated;
grant select (id, workspace_id, requested_by, worker_id, job_type, input, status,
  result_text, error_text, created_at, updated_at, completed_at)
  on public.worker_jobs to authenticated;
grant insert (workspace_id, requested_by, job_type, input) on public.worker_jobs to authenticated;
grant select (id, workspace_id, worker_id, job_id, event_type, summary, created_at)
  on public.worker_activity to authenticated;

create policy workers_select_member on public.laptop_workers
  for select to authenticated using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = laptop_workers.workspace_id and wm.user_id = (select auth.uid())
  ));

create policy worker_jobs_select_member on public.worker_jobs
  for select to authenticated using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = worker_jobs.workspace_id and wm.user_id = (select auth.uid())
  ));
create policy worker_jobs_insert_member on public.worker_jobs
  for insert to authenticated with check (
    requested_by = (select auth.uid())
    and status = 'queued'
    and worker_id is null
    and result_text = ''
    and error_text = ''
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = worker_jobs.workspace_id and wm.user_id = (select auth.uid())
    )
  );

create policy worker_activity_select_member on public.worker_activity
  for select to authenticated using (exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = worker_activity.workspace_id and wm.user_id = (select auth.uid())
  ));

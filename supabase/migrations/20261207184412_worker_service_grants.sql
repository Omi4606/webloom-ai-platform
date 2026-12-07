-- Grant the Edge Function's server role only the columns it needs for pairing,
-- health checks, job claiming, and worker activity. No client roles are changed.

grant usage on schema public to service_role;

grant select (workspace_id, user_id, role)
  on public.workspace_members to service_role;

grant select (id, workspace_id, created_by, code_hash, claimed_at, expires_at),
  insert (workspace_id, created_by, code_hash, expires_at),
  update (claimed_at)
  on public.worker_pairings to service_role;

grant select (id, workspace_id, label, status, created_by),
  insert (workspace_id, created_by, label, status, worker_version, last_seen_at),
  update (status, last_seen_at, model_name)
  on public.laptop_workers to service_role;

grant select (worker_id, token_hash, expires_at, revoked_at),
  insert (worker_id, token_hash, expires_at),
  update (revoked_at)
  on public.worker_sessions to service_role;

grant select (id, workspace_id, worker_id, job_type, input, status, created_at),
  update (worker_id, status, updated_at, result_text, error_text, completed_at)
  on public.worker_jobs to service_role;

grant insert (workspace_id, worker_id, job_id, event_type, summary)
  on public.worker_activity to service_role;


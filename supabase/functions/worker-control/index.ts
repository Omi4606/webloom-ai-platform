import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors })
const required = (value: unknown, max = 200) => typeof value === 'string' && value.trim().length > 0 && value.length <= max

const url = Deno.env.get('SUPABASE_URL') ?? ''
const secretMap = (() => {
  try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string> }
  catch { return {} as Record<string, string> }
})()
const adminKey = secretMap.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const admin = url && adminKey ? createClient(url, adminKey, { auth: { autoRefreshToken: false, persistSession: false } }) : null

function randomToken(bytes = 32) {
  const value = crypto.getRandomValues(new Uint8Array(bytes))
  let binary = ''
  for (const byte of value) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}
async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('')
}
function bearer(req: Request) { return (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim() }
async function userFromRequest(req: Request) {
  const token = bearer(req)
  if (!admin || !token) return null
  const { data, error } = await admin.auth.getUser(token)
  return error ? null : data.user
}
async function memberRole(workspaceId: string, userId: string) {
  if (!admin) return null
  const { data } = await admin.from('workspace_members').select('role')
    .eq('workspace_id', workspaceId).eq('user_id', userId).maybeSingle()
  return data?.role ?? null
}
async function logEvent(input: { workspace_id: string; worker_id?: string | null; job_id?: string | null; event_type: string; summary: string }) {
  await admin?.from('worker_activity').insert(input)
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Use POST for worker control.' }, 405)
  if (!admin) return json({ error: 'Worker service is not configured.' }, 503)
  const length = Number(req.headers.get('content-length') ?? '0')
  if (length > 24_000) return json({ error: 'Request is too large.' }, 413)

  let body: Record<string, unknown>
  try { body = await req.json() as Record<string, unknown> }
  catch { return json({ error: 'Request body must be JSON.' }, 400) }
  const action = body.action

  if (action === 'pair') {
    const code = body.code
    const label = typeof body.label === 'string' ? body.label.trim().slice(0, 80) : 'My laptop'
    if (!required(code, 120)) return json({ error: 'Enter a valid one-time pairing code.' }, 400)
    const codeHash = await hash(String(code))
    const { data: pairing } = await admin.from('worker_pairings').select('id,workspace_id,created_by')
      .eq('code_hash', codeHash).is('claimed_at', null).gt('expires_at', new Date().toISOString()).maybeSingle()
    if (!pairing) return json({ error: 'That pairing code is invalid, expired, or already used. Create a fresh code in Webloom.' }, 401)
    const now = new Date().toISOString()
    const { data: claimed } = await admin.from('worker_pairings').update({ claimed_at: now })
      .eq('id', pairing.id).is('claimed_at', null).select('id').maybeSingle()
    if (!claimed) return json({ error: 'That pairing code was just used. Create a fresh code in Webloom.' }, 409)

    const { data: worker, error: workerError } = await admin.from('laptop_workers').insert({
      workspace_id: pairing.workspace_id, created_by: pairing.created_by,
      label: label || 'My laptop', status: 'online', worker_version: '0.1.0', last_seen_at: now,
    }).select('id').single()
    if (workerError || !worker) return json({ error: 'Could not register this laptop. Create a new pairing code and try again.' }, 500)

    const sessionToken = `wkr_${randomToken(32)}`
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    const { error: sessionError } = await admin.from('worker_sessions').insert({ worker_id: worker.id, token_hash: await hash(sessionToken), expires_at: expiresAt })
    if (sessionError) {
      await admin.from('laptop_workers').update({ status: 'offline' }).eq('id', worker.id)
      return json({ error: 'Could not create a secure laptop session. Create a new pairing code and try again.' }, 500)
    }
    await logEvent({ workspace_id: pairing.workspace_id, worker_id: worker.id, event_type: 'worker.paired', summary: `${label || 'Laptop'} paired with this workspace` })
    return json({ worker_id: worker.id, worker_token: sessionToken, expires_at: expiresAt })
  }

  if (action === 'create_pairing') {
    const user = await userFromRequest(req)
    if (!user) return json({ error: 'Sign in to pair a laptop.' }, 401)
    const workspaceId = body.workspace_id
    if (!required(workspaceId, 64)) return json({ error: 'Choose a valid workspace.' }, 400)
    const role = await memberRole(String(workspaceId), user.id)
    if (!role) return json({ error: 'You do not have access to this workspace.' }, 403)
    if (role !== 'owner' && role !== 'admin') return json({ error: 'Only a workspace owner or admin can pair a laptop.' }, 403)
    const { count } = await admin.from('worker_pairings').select('id', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId).is('claimed_at', null).gt('expires_at', new Date().toISOString())
    if ((count ?? 0) >= 3) return json({ error: 'There are already three active pairing codes. Wait for one to expire, then try again.' }, 429)
    const code = `wb_${randomToken(24)}`
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()
    const { error } = await admin.from('worker_pairings').insert({ workspace_id: workspaceId, created_by: user.id, code_hash: await hash(code), expires_at: expiresAt })
    if (error) return json({ error: 'Could not create a pairing code. Please try again.' }, 500)
    return json({ code, expires_at: expiresAt })
  }

  if (action === 'revoke') {
    const user = await userFromRequest(req)
    if (!user) return json({ error: 'Sign in to manage this laptop.' }, 401)
    if (!required(body.worker_id, 64)) return json({ error: 'Choose a laptop to disconnect.' }, 400)
    const { data: worker } = await admin.from('laptop_workers').select('id,workspace_id,label,created_by')
      .eq('id', body.worker_id).maybeSingle()
    const role = worker ? await memberRole(worker.workspace_id, user.id) : null
    if (!worker || !role) return json({ error: 'That laptop is not in your workspace.' }, 404)
    if (role !== 'owner' && role !== 'admin' && worker.created_by !== user.id) return json({ error: 'Only the device owner or a workspace admin can disconnect this laptop.' }, 403)
    const now = new Date().toISOString()
    await admin.from('worker_sessions').update({ revoked_at: now }).eq('worker_id', worker.id).is('revoked_at', null)
    const { error } = await admin.from('laptop_workers').update({ status: 'revoked' }).eq('id', worker.id)
    if (error) return json({ error: 'Could not disconnect this laptop.' }, 500)
    await logEvent({ workspace_id: worker.workspace_id, worker_id: worker.id, event_type: 'worker.revoked', summary: `${worker.label} was disconnected` })
    return json({ ok: true })
  }

  const token = bearer(req)
  if (!token.startsWith('wkr_')) return json({ error: 'A valid laptop session is required.' }, 401)
  const { data: session } = await admin.from('worker_sessions').select('worker_id,expires_at,revoked_at')
    .eq('token_hash', await hash(token)).is('revoked_at', null).gt('expires_at', new Date().toISOString()).maybeSingle()
  if (!session) return json({ error: 'Laptop session expired or disconnected. Pair this laptop again in Webloom.' }, 401)
  const { data: worker } = await admin.from('laptop_workers').select('id,workspace_id,label,status')
    .eq('id', session.worker_id).maybeSingle()
  if (!worker || worker.status === 'revoked') return json({ error: 'This laptop has been disconnected in Webloom.' }, 401)

  const now = new Date().toISOString()
  const modelName = typeof body.model_name === 'string' ? body.model_name.slice(0, 120) : undefined
  await admin.from('laptop_workers').update({ status: 'online', last_seen_at: now, ...(modelName === undefined ? {} : { model_name: modelName }) }).eq('id', worker.id)

  if (action === 'heartbeat') return json({ ok: true, server_time: now })
  if (action === 'claim_job' || action === 'work_cycle') {
    if (action === 'work_cycle' && body.ready !== true) return json({ ok: true, job: null, server_time: now })
    const { data: queued } = await admin.from('worker_jobs').select('id,job_type,input')
      .eq('workspace_id', worker.workspace_id).eq('status', 'queued').order('created_at').limit(1).maybeSingle()
    if (!queued) return json({ ok: true, job: null, server_time: now })
    const { data: claimed } = await admin.from('worker_jobs').update({ status: 'running', worker_id: worker.id, updated_at: now })
      .eq('id', queued.id).eq('status', 'queued').select('id,job_type,input').maybeSingle()
    if (!claimed) return json({ ok: true, job: null, server_time: now })
    await logEvent({ workspace_id: worker.workspace_id, worker_id: worker.id, job_id: claimed.id, event_type: 'job.claimed', summary: `${worker.label} started a private AI draft` })
    return json({ ok: true, job: claimed, server_time: now })
  }
  if (action === 'complete_job' || action === 'fail_job') {
    if (!required(body.job_id, 64)) return json({ error: 'A job id is required.' }, 400)
    const isComplete = action === 'complete_job'
    const result = typeof body.result === 'string' ? body.result : ''
    const message = typeof body.error === 'string' ? body.error.slice(0, 1000) : 'The laptop worker could not complete this draft.'
    if (isComplete && (result.length < 1 || result.length > 20000)) return json({ error: 'Draft length is outside the allowed range.' }, 400)
    const { data: job, error } = await admin.from('worker_jobs').update({
      status: isComplete ? 'completed' : 'failed', result_text: isComplete ? result : '',
      error_text: isComplete ? '' : message, updated_at: now, completed_at: now,
    }).eq('id', body.job_id).eq('worker_id', worker.id).eq('status', 'running')
      .select('id,workspace_id').maybeSingle()
    if (error || !job) return json({ error: 'This job is no longer assigned to this laptop.' }, 409)
    await logEvent({ workspace_id: job.workspace_id, worker_id: worker.id, job_id: job.id, event_type: isComplete ? 'job.completed' : 'job.failed', summary: isComplete ? `${worker.label} finished an AI draft` : `${worker.label} could not finish an AI draft` })
    return json({ ok: true })
  }
  return json({ error: 'Unknown worker action.' }, 400)
})

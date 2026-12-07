import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowRight, Check, LoaderCircle, LockKeyhole, Sparkles } from 'lucide-react'
import App from './App'
import { demoMode, supabase } from './lib/supabase'
import Workspace from './Workspace'

export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase) && !demoMode)
  useEffect(() => {
    if (demoMode || !supabase) return
    let active = true
    supabase.auth.getSession().then(({ data }) => { if (active) { setSession(data.session); setLoading(false) } })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => { setSession(next); setLoading(false) })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  if (demoMode) return <App />
  if (!supabase) return <AuthFrame><div className="auth-brand"><div className="brand-mark"><span/><span/><span/><span/></div><b>webloom<span>.</span></b></div><div className="auth-panel"><div className="auth-eyebrow">SETUP REQUIRED</div><h1>Connect your workspace.</h1><p>Add the Webloom Supabase URL and publishable key to your local <code>.env.local</code> file, then restart the app.</p><div className="auth-safe"><LockKeyhole size={17}/><span>Use the publishable key only. Never put a service role key in browser settings.</span></div></div></AuthFrame>
  if (loading) return <AuthFrame><div className="auth-loading"><LoaderCircle className="spin"/><span>Opening your secure workspace…</span></div></AuthFrame>
  return session ? <Workspace session={session} onSignOut={() => supabase!.auth.signOut()} /> : <SignIn />
}

function SignIn() {
  const [mode, setMode] = useState<'signin'|'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage(''); setBusy(true)
    try {
      if (!supabase) return
      if (mode === 'signin') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) throw authError
      } else {
        const { data, error: authError } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, workspace_name: workspaceName || `${fullName}'s workspace` }, emailRedirectTo: window.location.origin } })
        if (authError) throw authError
        if (!data.session) setMessage('Check your inbox to confirm your email. Your private workspace will be ready after confirmation.')
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.') }
    finally { setBusy(false) }
  }
  return <AuthFrame>
    <div className="auth-brand"><div className="brand-mark"><span/><span/><span/><span/></div><b>webloom<span>.</span></b></div>
    <div className="auth-layout"><section className="auth-story"><div className="auth-eyebrow"><Sparkles size={14}/> YOUR BUSINESS, IN FULL BLOOM</div><h1>Make room for<br/><em>your best work.</em></h1><p>A calmer operating system for the work that moves your business forward.</p><div className="auth-points"><span><Check/> Your workspace, kept private</span><span><Check/> Every important action stays yours to approve</span><span><Check/> One clear place to move work forward</span></div><div className="auth-quote">“Clarity creates momentum.”<small>— The Webloom principle</small></div></section>
      <section className="auth-card"><div className="auth-card-top"><div className="auth-icon"><LockKeyhole size={19}/></div><span>SECURE WORKSPACE</span></div><h2>{mode === 'signin' ? 'Welcome back' : 'Create your workspace'}</h2><p className="auth-sub">{mode === 'signin' ? 'Sign in to pick up where your business left off.' : 'A fresh, private space for your team to work.'}</p>
        <form onSubmit={submit} className="auth-form">{mode === 'signup' && <><label>Your name<input required autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Alex Morgan"/></label><label>Workspace name<input value={workspaceName} onChange={e=>setWorkspaceName(e.target.value)} placeholder="Studio name (optional)"/></label></>}
          <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/></label><label>Password<input required type="password" minLength={8} autoComplete={mode === 'signin'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
          {error && <div className="auth-error" role="alert">{error}</div>}{message && <div className="auth-success" role="status">{message}</div>}
          <button className="auth-submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={17}/> Working…</> : <>{mode === 'signin' ? 'Sign in securely' : 'Create my workspace'}<ArrowRight size={16}/></>}</button>
        </form><div className="auth-switch">{mode === 'signin' ? 'New to Webloom?' : 'Already have a workspace?'} <button onClick={()=>{setMode(mode === 'signin'?'signup':'signin');setError('');setMessage('')}}>{mode === 'signin'?'Create an account':'Sign in'}</button></div><div className="auth-footnote"><LockKeyhole size={12}/> Protected by Supabase Auth and workspace-level access rules</div>
      </section></div><div className="auth-copyright">WEBLOOM AI <span>·</span> A MORE THOUGHTFUL WAY TO WORK</div>
  </AuthFrame>
}
function AuthFrame({children}:{children:ReactNode}) { return <main className="auth-frame">{children}</main> }

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Bot,
  Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, Command,
  FileText, Gauge, Inbox, LayoutDashboard, ListChecks,
  Menu, Moon, MoreHorizontal, Plus, Search, Settings2, ShieldCheck,
  Sparkles, Sun, Users, Workflow, X, Zap,
} from 'lucide-react'

type Section = 'Overview' | 'AI workspace' | 'CRM & leads' | 'Task inbox' | 'Content studio' | 'Automations' | 'Approvals' | 'Activity log' | 'Laptop worker' | 'Settings'
type Approval = { id: number; kind: string; title: string; detail: string; initials: string; color: string; time: string }

const primaryNav: { label: Section; icon: typeof LayoutDashboard; badge?: string }[] = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'AI workspace', icon: Bot },
  { label: 'CRM & leads', icon: Users, badge: '12' },
  { label: 'Task inbox', icon: Inbox, badge: '8' },
  { label: 'Content studio', icon: FileText },
]
const systemNav: { label: Section; icon: typeof Workflow; badge?: string }[] = [
  { label: 'Automations', icon: Workflow },
  { label: 'Approvals', icon: ShieldCheck, badge: '3' },
  { label: 'Activity log', icon: Activity },
  { label: 'Laptop worker', icon: Gauge },
]
const initialApprovals: Approval[] = [
  { id: 1, kind: 'OUTREACH · EMAIL', title: 'Follow up with Olivia Chen', detail: 'Draft reply · Northstar Studio', initials: 'OC', color: 'lilac', time: '12 min ago' },
  { id: 2, kind: 'CONTENT · LINKEDIN', title: 'The quiet power of a clear brief', detail: 'Scheduled post · Webloom', initials: 'WL', color: 'sage', time: '38 min ago' },
  { id: 3, kind: 'CRM · LEAD UPDATE', title: 'Move Marcus Reed to discovery', detail: 'Qualification complete · Fieldnote', initials: 'MR', color: 'peach', time: '1 hr ago' },
]

function App() {
  const [section, setSection] = useState<Section>('Overview')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [approvals, setApprovals] = useState(initialApprovals)
  const [toast, setToast] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen((open) => !open) }
      if (event.key === 'Escape') setPaletteOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const allNav = [...primaryNav, ...systemNav, { label: 'Settings' as Section, icon: Settings2 }]
  const filteredNav = useMemo(() => allNav.filter((item) => item.label.toLowerCase().includes(query.toLowerCase())), [query])

  const chooseSection = (next: Section) => { setSection(next); setPaletteOpen(false); setMobileNavOpen(false) }
  const decideApproval = (id: number, decision: 'approved' | 'dismissed') => {
    const item = approvals.find((approval) => approval.id === id)
    setApprovals((current) => current.filter((approval) => approval.id !== id))
    setToast(item ? `${item.title} ${decision}` : `Action ${decision}`)
  }

  return (
    <div className="app-shell" data-theme={theme}>
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></div>
          <span className="brand-name">webloom<span className="brand-period">.</span></span>
          <button className="icon-button sidebar-close" aria-label="Close menu" onClick={() => setMobileNavOpen(false)}><X size={18} /></button>
        </div>

        <button className="workspace-switcher">
          <div className="workspace-avatar">W</div>
          <span className="workspace-copy"><strong>Webloom Studio</strong><small>Free workspace</small></span>
          <ChevronDown size={15} className="muted-icon" />
        </button>

        <div className="nav-scroll">
          <p className="nav-caption">WORKSPACE</p>
          <nav aria-label="Workspace">
            {primaryNav.map((item) => <NavButton key={item.label} item={item} active={section === item.label} onClick={() => chooseSection(item.label)} />)}
          </nav>
          <p className="nav-caption system-caption">OPERATIONS</p>
          <nav aria-label="Operations">
            {systemNav.map((item) => <NavButton key={item.label} item={item} active={section === item.label} onClick={() => chooseSection(item.label)} />)}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="worker-card">
            <div className="worker-top"><span className="status-dot" /><span>Worker is ready</span><MoreHorizontal size={16} /></div>
            <p>Your laptop employee is online and available.</p>
            <button onClick={() => chooseSection('Laptop worker')}>View worker <ArrowRight size={14} /></button>
          </div>
          <NavButton item={{ label: 'Settings', icon: Settings2 }} active={section === 'Settings'} onClick={() => chooseSection('Settings')} compact />
          <button className="profile-row">
            <div className="profile-avatar">OM</div>
            <span className="profile-copy"><strong>Omi Mehta</strong><small>Workspace owner</small></span>
            <MoreHorizontal size={18} className="muted-icon" />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{section}</strong></div>
          <div className="topbar-actions">
            <button className="search-trigger" onClick={() => setPaletteOpen(true)} aria-label="Open command palette"><Search size={16} /><span>Search anything...</span><kbd><Command size={11} /> K</kbd></button>
            <span className="topbar-divider" />
            <button className="icon-button theme-toggle" aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</button>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="topbar-avatar">OM</div>
          </div>
        </header>

        <div className="page-content">
          {section === 'Overview' ? <Overview approvals={approvals} onDecide={decideApproval} onNavigate={chooseSection} onToast={setToast} /> : <SectionPage section={section} onNavigate={chooseSection} onToast={setToast} />}
        </div>
      </main>

      {paletteOpen && <div className="palette-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false) }}>
        <section className="command-palette" role="dialog" aria-modal="true" aria-label="Command palette">
          <div className="palette-search"><Search size={19} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Where would you like to go?" /><kbd>ESC</kbd><button aria-label="Close command palette" onClick={() => setPaletteOpen(false)}><X size={17} /></button></div>
          <p className="palette-label">JUMP TO</p>
          <div className="palette-results">{filteredNav.length ? filteredNav.map((item) => <button key={item.label} onClick={() => chooseSection(item.label)}><item.icon size={17} /><span>{item.label}</span><ArrowRight size={15} /></button>) : <div className="palette-empty">No destinations match “{query}”</div>}</div>
          <div className="palette-footer"><span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span><span><kbd>↵</kbd> to open</span><span className="palette-hint"><Sparkles size={13} /> A little focus goes a long way.</span></div>
        </section>
      </div>}
      {toast && <div className="toast" role="status"><Check size={16} />{toast}</div>}
    </div>
  )
}

function NavButton({ item, active, onClick, compact = false }: { item: { label: Section; icon: typeof LayoutDashboard; badge?: string }; active: boolean; onClick: () => void; compact?: boolean }) {
  const Icon = item.icon
  return <button className={`nav-item ${active ? 'nav-active' : ''} ${compact ? 'nav-compact' : ''}`} onClick={onClick} aria-current={active ? 'page' : undefined}><Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.badge && <small>{item.badge}</small>}</button>
}

function Overview({ approvals, onDecide, onNavigate, onToast }: { approvals: Approval[]; onDecide: (id: number, decision: 'approved' | 'dismissed') => void; onNavigate: (section: Section) => void; onToast: (message: string) => void }) {
  return <>
    <div className="welcome-row">
      <div><div className="eyebrow"><span className="eyebrow-line" />MONDAY, DECEMBER 7, 2026</div><h1>A little progress<br className="mobile-break" /> goes a long way<span className="title-period">.</span></h1><p className="welcome-subtitle">Here’s the shape of your business today. You’re right where you need to be.</p></div>
      <button className="primary-button" onClick={() => onToast('Your new task is ready to shape')}><Plus size={17} /> Create a task</button>
    </div>

    <div className="status-strip"><span className="status-icon"><Sparkles size={16} /></span><p><strong>Your AI team made 14 small wins</strong><span> since you were last here.</span></p><button onClick={() => onNavigate('Activity log')}>See what moved <ArrowRight size={14} /></button><span className="strip-sparkle">✳</span></div>

    <section className="metrics-grid" aria-label="Business overview">
      <MetricCard label="Open opportunities" value="24" change="+4 this week" icon={<Users size={17} />} trend="up" detail="Across 3 active stages" />
      <MetricCard label="Tasks in motion" value="18" change="6 due today" icon={<ListChecks size={17} />} trend="neutral" detail="Your team is on track" />
      <MetricCard label="Time given back" value="6.4h" change="+18% this week" icon={<Zap size={17} />} trend="up" detail="By your AI employees" />
      <MetricCard label="Needs your eye" value={String(approvals.length).padStart(2, '0')} change="Ready for review" icon={<ShieldCheck size={17} />} trend="warm" detail="Nothing moves without you" />
    </section>

    <div className="dashboard-grid">
      <section className="panel pulse-panel">
        <div className="panel-heading"><div><div className="section-kicker">THE BIG PICTURE</div><h2>Business pulse</h2></div><button className="period-select">This week <ChevronDown size={14} /></button></div>
        <div className="pulse-summary"><div><strong>Looking steady</strong><p>A healthy rhythm, with room to grow.</p></div><span className="pulse-pill"><span /> On track</span></div>
        <div className="chart-area">
          <div className="chart-y-labels"><span>$12k</span><span>$8k</span><span>$4k</span><span>$0</span></div>
          <div className="chart-main"><div className="chart-gridlines"><i /><i /><i /><i /></div><div className="bar-chart" role="img" aria-label="Revenue by day this week, trending upward"><ChartBar day="M" height="39%" /><ChartBar day="T" height="55%" /><ChartBar day="W" height="47%" /><ChartBar day="T" height="72%" /><ChartBar day="F" height="64%" today /><ChartBar day="S" height="31%" muted /><ChartBar day="S" height="23%" muted /></div><div className="chart-tooltip"><span>FRIDAY, DEC 4</span><strong>$9,240</strong><small><ArrowUpRight size={12} /> 12.8% vs last week</small></div><div className="chart-x-labels"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div></div>
        </div>
        <div className="chart-legend"><span><i className="legend-dot revenue" /> Revenue</span><span><i className="legend-dot goal" /> Weekly goal</span><button onClick={() => onToast('Revenue details will be available when your CRM is connected')}>View report <ArrowRight size={13} /></button></div>
      </section>

      <section className="panel activity-panel">
        <div className="panel-heading"><div><div className="section-kicker">YOUR TEAM, AT WORK</div><h2>Recent activity</h2></div><button className="icon-button panel-more" aria-label="More activity options"><MoreHorizontal size={18} /></button></div>
        <div className="activity-list">
          <ActivityRow initials="AI" name="Research assistant" text="found 6 promising leads" meta="CRM · 8 min ago" color="activity-lilac" icon={<Sparkles size={12} />} />
          <ActivityRow initials="OM" name="You" text="closed the loop with Fieldnote" meta="CRM · 42 min ago" color="activity-peach" />
          <ActivityRow initials="AI" name="Content partner" text="prepared a fresh post for review" meta="CONTENT · 1 hr ago" color="activity-sage" icon={<FileText size={12} />} />
          <ActivityRow initials="AI" name="Workflow assistant" text="sorted 4 tasks by priority" meta="TASKS · 2 hr ago" color="activity-blue" icon={<Workflow size={12} />} />
        </div>
        <button className="panel-link" onClick={() => onNavigate('Activity log')}>Open activity log <ArrowRight size={14} /></button>
      </section>
    </div>

    <section className="panel approvals-panel">
      <div className="panel-heading approvals-heading"><div><div className="section-kicker">A HUMAN IN THE LOOP</div><h2>Waiting on you <span className="heading-count">{approvals.length}</span></h2><p>Thoughtful work, ready for your final say.</p></div><button className="text-link" onClick={() => onNavigate('Approvals')}>Open approval centre <ArrowRight size={14} /></button></div>
      {approvals.length ? <div className="approval-list">{approvals.slice(0, 3).map((item) => <article className="approval-item" key={item.id}><div className={`approval-avatar ${item.color}`}>{item.initials}</div><div className="approval-copy"><span className="approval-kind">{item.kind}</span><h3>{item.title}</h3><p>{item.detail}</p></div><span className="approval-time">{item.time}</span><div className="approval-actions"><button className="approve-button" onClick={() => onDecide(item.id, 'approved')}><Check size={14} /> Approve</button><button className="dismiss-button" onClick={() => onDecide(item.id, 'dismissed')}>Review</button></div></article>)}</div> : <div className="empty-state"><div><CheckCheck size={20} /></div><strong>You’re all caught up.</strong><p>Anything that needs your attention will land here.</p></div>}
    </section>

    <div className="bottom-note"><span className="note-mark">w.</span><span>Good work is rarely loud. <strong>Keep growing at your own pace.</strong></span><button onClick={() => onNavigate('AI workspace')}>Meet your AI team <ArrowRight size={13} /></button></div>
  </>
}

function MetricCard({ label, value, change, icon, trend, detail }: { label: string; value: string; change: string; icon: ReactNode; trend: 'up' | 'neutral' | 'warm'; detail: string }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${trend}`}>{icon}</span></div><div className="metric-value-row"><strong>{value}</strong><span className={`metric-change ${trend}`}>{trend === 'up' ? <ArrowUpRight size={13} /> : trend === 'warm' ? <span className="change-dot" /> : <ArrowDownRight size={13} />}{change}</span></div><p>{detail}</p></article>
}

function ChartBar({ day, height, today = false, muted = false }: { day: string; height: string; today?: boolean; muted?: boolean }) {
  return <div className="bar-column"><div className={`bar-track ${today ? 'bar-today' : ''} ${muted ? 'bar-muted' : ''}`} style={{ height }}><span /></div><small>{day}</small></div>
}

function ActivityRow({ initials, name, text, meta, color, icon }: { initials: string; name: string; text: string; meta: string; color: string; icon?: React.ReactNode }) {
  return <div className="activity-row"><div className={`activity-avatar ${color}`}>{icon || initials}</div><div className="activity-content"><p><strong>{name}</strong> {text}</p><small>{meta}</small></div><ChevronRight size={15} className="activity-chevron" /></div>
}

function SectionPage({ section, onNavigate, onToast }: { section: Section; onNavigate: (section: Section) => void; onToast: (message: string) => void }) {
  const descriptions: Record<Section, string> = {
    'AI workspace': 'A capable team, with you at the centre.', 'CRM & leads': 'Every relationship deserves a thoughtful next step.', 'Task inbox': 'A clear place for the work that matters.', 'Content studio': 'Good ideas, shaped into work worth sharing.',
    Automations: 'Small systems that make room for your best work.', Approvals: 'Your sign-off is the last step before anything goes out.', 'Activity log': 'A clear, human-readable record of work in motion.', 'Laptop worker': 'Your local AI employee, connected and under your control.', Settings: 'Make this workspace feel like yours.', Overview: '',
  }
  const isApproval = section === 'Approvals'
  const isWorker = section === 'Laptop worker'
  const Icon = isApproval ? ShieldCheck : isWorker ? Gauge : section === 'CRM & leads' ? Users : section === 'Task inbox' ? Inbox : section === 'Automations' ? Workflow : section === 'Content studio' ? FileText : section === 'Activity log' ? Activity : section === 'Settings' ? Settings2 : Bot
  return <div className="section-page"><div className="eyebrow"><span className="eyebrow-line" />WEBLOOM WORKSPACE</div><div className="section-title-row"><div><h1>{section}<span className="title-period">.</span></h1><p className="welcome-subtitle">{descriptions[section]}</p></div>{section !== 'Settings' && <button className="primary-button" onClick={() => onToast(`${section} is ready for your next step`)}><Plus size={17} /> {isApproval ? 'Review queue' : 'Get started'}</button>}</div>
    <div className="section-hero"><div className="section-hero-icon"><Icon size={23} /></div><div><span className="section-kicker">A FRESH SPACE TO BEGIN</span><h2>{isApproval ? 'Your approval centre is clear.' : isWorker ? 'Your laptop worker is connected.' : `Your ${section.toLowerCase()} starts here.`}</h2><p>{isApproval ? 'New drafts and external actions will wait here for your review before anything is sent.' : isWorker ? 'Connected · Ready for local tasks · No jobs running' : 'This space is part of the new Webloom foundation. We’ll build it in thoughtful, useful steps.'}</p></div>{isWorker && <span className="worker-live"><i /> Online</span>}</div>
    <div className="section-next"><div><span className="section-kicker">WHAT’S NEXT</span><h2>{isApproval ? 'Your approval queue is empty' : 'Build the first useful thing'}</h2><p>{isApproval ? 'Nothing has been sent or changed without your say.' : 'The first release focuses on clear tasks, useful context, and a calm place to make decisions.'}</p></div><button className="outline-button" onClick={() => onNavigate(isApproval ? 'Overview' : 'Task inbox')}>{isApproval ? 'Back to overview' : 'Explore task inbox'} <ArrowRight size={15} /></button></div>
    <div className="foundation-note"><span><CircleHelp size={16} /></span><p><strong>Built for human judgement.</strong> AI can prepare work and suggest a next step. Sending messages, changing records, and other external actions always wait for approval.</p></div>
    <div className="section-shortcuts"><span className="section-kicker">QUICK ACCESS</span><div>{(['Overview', 'Task inbox', 'Approvals'] as Section[]).filter((item) => item !== section).map((item) => <button key={item} onClick={() => onNavigate(item)}>{item}<ArrowRight size={14} /></button>)}</div></div>
  </div>
}

export default App

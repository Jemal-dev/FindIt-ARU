import { useEffect, useState } from 'react'
import { ArrowRight, ClipboardList, FilePlus2, HeartHandshake, MapPin, PackageCheck, RefreshCw, Search, Sparkles, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../components/AuthProvider.jsx'
import { ActionLink } from '../components/Button.jsx'
import { apiRequest } from '../lib/api.js'

const itemPath = (id) => `/student/items/${id}`
const emptyDashboard = () => ({ summary: { lost: null, found: null, claims: null, matches: null }, reports: null, matches: null, claims: null, browseItems: null })
const sourceLabels = { lost: 'Lost item count', found: 'Found item count', reports: 'Recent reports', claims: 'Claims', matches: 'Possible matches', browseItems: 'Campus items' }
const numberFormat = new Intl.NumberFormat()

const metrics = [
  { key: 'lost', label: 'Lost reports', icon: Search, tone: 'rose' },
  { key: 'found', label: 'Found reports', icon: PackageCheck, tone: 'cyan' },
  { key: 'claims', label: 'My claims', icon: HeartHandshake, tone: 'amber' },
  { key: 'matches', label: 'My matches', icon: Sparkles, tone: 'blue' },
]

const metricTone = {
  rose: 'bg-rose-50 text-rose-700 ring-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/10',
  cyan: 'bg-cyan-50 text-cyan-800 ring-cyan-100 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-500/10',
  amber: 'bg-amber-50 text-amber-800 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/10',
  blue: 'bg-blue-50 text-blue-800 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/10',
}

function reportStatus(item) {
  if (item.reviewStatus === 'pending') return 'Pending review'
  if (item.reviewStatus === 'rejected') return 'Needs update'
  if (item.reviewStatus === 'approved') return item.status === 'open' ? 'Approved' : item.status
  return item.status
}

function reportStatusClass(item) {
  if (item.reviewStatus === 'pending') return 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300'
  if (item.reviewStatus === 'rejected') return 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300'
  if (item.status === 'resolved') return 'bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300'
  if (item.status === 'closed') return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
  return 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300'
}

function CompactEmpty({ icon: Icon, title, description, children }) {
  return <div className="flex min-h-36 flex-col items-center justify-center px-5 py-7 text-center">
    <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/10"><Icon size={18} aria-hidden="true" /></span>
    <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p>
    {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
}

function Section({ id, title, description, to, linkLabel = 'View all', children, className = '' }) {
  return <section className={`overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card transition-shadow duration-200 dark:border-slate-800 dark:bg-slate-900 ${className}`} aria-labelledby={id}>
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
      <div className="min-w-0"><h2 id={id} className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h2><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p></div>
      {to && <Link to={to} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-50 hover:text-blue-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-300 dark:hover:bg-blue-500/10 dark:hover:text-cyan-200">{linkLabel}<ArrowRight size={14} aria-hidden="true" /></Link>}
    </header>
    {children}
  </section>
}

function LoadingPanel({ label }) {
  return <div className="grid min-h-36 place-items-center gap-2 text-xs text-slate-500 dark:text-slate-400" role="status"><span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700 dark:border-blue-900 dark:border-t-cyan-300" aria-hidden="true" /><span>{label}</span></div>
}

function RequestError({ label }) {
  return <div className="grid min-h-36 place-items-center px-5 py-6 text-center" role="status"><div><p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label} could not be loaded</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Use the retry option above to try again.</p></div></div>
}

export function StudentDashboard() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(emptyDashboard)
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setDashboard(emptyDashboard())
    setErrors({})
    setLoading(true)

    const requests = [
      ['lost', '/api/items/mine?reportType=lost&limit=1', (result) => setDashboard((current) => ({ ...current, summary: { ...current.summary, lost: result.pagination.total } }))],
      ['found', '/api/items/mine?reportType=found&limit=1', (result) => setDashboard((current) => ({ ...current, summary: { ...current.summary, found: result.pagination.total } }))],
      ['reports', '/api/items/mine?limit=5', (result) => setDashboard((current) => ({ ...current, reports: result.items }))],
      ['claims', '/api/claims/mine', (result) => setDashboard((current) => ({ ...current, summary: { ...current.summary, claims: result.claims.length }, claims: result.claims.slice(0, 3) }))],
      ['matches', '/api/matches/mine', (result) => setDashboard((current) => ({ ...current, summary: { ...current.summary, matches: result.matches.length }, matches: result.matches }))],
      ['browseItems', '/api/items?limit=4', (result) => setDashboard((current) => ({ ...current, browseItems: result.items }))],
    ]

    const pending = requests.map(([key, path, applyResult]) => apiRequest(path, { signal })
      .then((result) => {
        if (signal.aborted) return
        applyResult(result)
      })
      .catch((requestError) => {
        if (!signal.aborted && requestError.name !== 'AbortError') setErrors((current) => ({ ...current, [key]: requestError.message }))
      }))

    Promise.all(pending).finally(() => {
      if (!signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [reloadKey])

  const firstName = user?.fullName?.trim().split(/\s+/)[0] || 'there'
  const roleName = user?.role === 'instructor' ? 'Instructor' : user?.role === 'staff' ? 'University staff' : 'Student'
  const failedSources = Object.keys(errors)

  return <div className="space-y-5 sm:space-y-6">
    <header className="relative isolate overflow-hidden rounded-2xl border border-blue-200/70 bg-gradient-to-br from-[#101a3a] via-[#172554] to-[#164e8b] px-5 py-5 text-white shadow-[0_18px_50px_rgba(23,37,84,.16)] sm:px-7 sm:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 -z-10 h-64 w-64 rounded-full bg-cyan-300/15 blur-3xl" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-cyan-200">{roleName} workspace</p><h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1><p className="mt-1.5 text-sm text-blue-100/80">Welcome back, {firstName}.</p></div>
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap">
          <ActionLink to="/student/reports/new/lost" variant="secondary" className="min-h-10 !border-white/20 !bg-white/[0.08] !text-white hover:!border-cyan-200/50 hover:!bg-white/[0.14]"><FilePlus2 size={15} />Report lost</ActionLink>
          <ActionLink to="/student/reports/new/found" className="min-h-10 !bg-gradient-to-r !from-blue-500 !to-cyan-500 shadow-[0_8px_24px_rgba(6,182,212,.2)] hover:!from-blue-400 hover:!to-cyan-400">Report found<ArrowRight size={14} /></ActionLink>
        </div>
      </div>
    </header>

    {failedSources.length > 0 && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/35 dark:text-rose-200 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0"><p className="font-semibold">Some workspace data is unavailable.</p><ul className="mt-1 space-y-0.5 text-rose-700/90 dark:text-rose-200/80">{failedSources.map((key) => <li key={key}>{sourceLabels[key]}: {errors[key]}</li>)}</ul></div>
      <button type="button" onClick={() => setReloadKey((key) => key + 1)} disabled={loading} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-rose-300 bg-white px-3.5 font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-wait disabled:opacity-60 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100 dark:hover:bg-rose-900"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />{loading ? 'Refreshing…' : 'Try again'}</button>
    </div>}

    <section aria-label={`${roleName} activity summary`} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {metrics.map(({ key, label, icon: Icon, tone }) => <article key={key} className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-900 sm:flex sm:min-h-[112px] sm:items-center sm:gap-4 sm:p-5">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 transition duration-200 group-hover:scale-105 sm:h-12 sm:w-12 ${metricTone[tone]}`}><Icon size={19} aria-hidden="true" /></span>
        <div className="mt-3 min-w-0 sm:mt-0"><p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-slate-950 dark:text-white" aria-live="polite">{loading && dashboard.summary[key] == null ? <span className="inline-block h-7 w-10 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" aria-label="Loading" /> : dashboard.summary[key] == null ? <span className="text-lg text-slate-400" aria-label="Unavailable">—</span> : numberFormat.format(dashboard.summary[key])}</p></div>
      </article>)}
    </section>

    <Section id="recent-activity-title" title="Recent activity" description="The latest lost and found reports you submitted." to="/student/reports" linkLabel="All reports">
      {loading && dashboard.reports == null ? <LoadingPanel label="Loading your recent reports…" /> : errors.reports ? <RequestError label="Recent reports" /> : dashboard.reports?.length ? <>
        <div className="space-y-2 p-3 md:hidden">{dashboard.reports.map((item) => <Link key={item.id} to={itemPath(item.id)} className="block rounded-xl border border-slate-200 p-3.5 transition hover:border-blue-300 hover:bg-blue-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:hover:border-blue-900 dark:hover:bg-blue-500/5">
          <div className="flex items-start justify-between gap-3"><span className="min-w-0 truncate text-sm font-semibold text-slate-900 dark:text-white">{item.title}</span><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${item.reportType === 'lost' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-300'}`}>{item.reportType}</span></div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400"><span className="inline-flex items-center gap-1"><MapPin size={12} />{item.location.name}</span><span>{item.category.name}</span><span>{item.eventDate}</span></div>
          <span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${reportStatusClass(item)}`}>{reportStatus(item)}</span>
        </Link>)}</div>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[600px] text-left text-xs"><thead><tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:border-slate-800"><th scope="col" className="px-5 py-3 sm:px-6">Item</th><th scope="col" className="px-4 py-3">Type</th><th scope="col" className="px-4 py-3">Location</th><th scope="col" className="px-4 py-3">Date</th><th scope="col" className="px-5 py-3 text-right sm:px-6">Status</th></tr></thead><tbody>{dashboard.reports.map((item) => <tr key={item.id} className="border-b border-slate-50 last:border-0 transition-colors hover:bg-blue-50/40 dark:border-slate-800/70 dark:hover:bg-blue-500/[0.04]"><td className="px-5 py-3.5 sm:px-6"><Link to={itemPath(item.id)} className="font-semibold text-slate-800 hover:text-blue-700 dark:text-slate-100 dark:hover:text-cyan-300">{item.title}</Link></td><td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${item.reportType === 'lost' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-300'}`}>{item.reportType}</span></td><td className="max-w-48 truncate px-4 py-3.5 text-slate-500 dark:text-slate-400">{item.location.name}</td><td className="whitespace-nowrap px-4 py-3.5 text-slate-500 dark:text-slate-400">{item.eventDate}</td><td className="px-5 py-3.5 text-right sm:px-6"><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${reportStatusClass(item)}`}>{reportStatus(item)}</span></td></tr>)}</tbody></table></div>
      </> : <CompactEmpty icon={ClipboardList} title="No recent reports" description="Reports you submit will appear here when they are available."><ActionLink to="/student/reports/new/lost" variant="secondary" className="min-h-9 !px-3 !text-xs">Report lost</ActionLink><ActionLink to="/student/reports/new/found" className="min-h-9 !px-3 !text-xs">Report found</ActionLink></CompactEmpty>}
    </Section>

    <Section id="my-matches-title" title="My matches" description="Potential connections found from your reports." to="/student/matches">
      {loading && dashboard.matches == null ? <LoadingPanel label="Checking possible matches…" /> : errors.matches ? <RequestError label="Possible matches" /> : dashboard.matches?.length ? <div className="grid gap-2.5 p-3 sm:grid-cols-2 sm:p-4">{dashboard.matches.slice(0, 4).map((match) => { const ownReport = match.lost.isMine ? match.lost : match.found; const otherReport = match.lost.isMine ? match.found : match.lost; return <article key={match.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-blue-200 dark:border-slate-800 dark:hover:border-blue-900"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-cyan-300"><Sparkles size={16} aria-hidden="true" /></span><div className="min-w-0 flex-1"><Link to={itemPath(otherReport.id)} className="block truncate text-xs font-semibold text-slate-900 hover:text-blue-700 dark:text-slate-100 dark:hover:text-cyan-300">{otherReport.title}</Link><p className="mt-1 truncate text-[10px] text-slate-500 dark:text-slate-400">Your report: {ownReport.title} · {match.score}% detail overlap</p></div><span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[9px] font-semibold capitalize text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">{match.status}</span></article> })}</div> : <CompactEmpty icon={Sparkles} title="No possible matches yet" description="Potential matches will appear here when another campus report shares enough details." />}
    </Section>

    <div className="grid gap-5 xl:grid-cols-2">
      <Section id="dashboard-claims-title" title="My claims" description="Recent ownership requests." to="/student/claims">
        {loading && dashboard.claims == null ? <LoadingPanel label="Loading your claims…" /> : errors.claims ? <RequestError label="Claims" /> : dashboard.claims?.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">{dashboard.claims.map((claim) => <Link key={claim.id} to="/student/claims" className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-blue-50/50 dark:hover:bg-blue-500/[0.04] sm:px-5"><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{claim.item.title}</p><p className="mt-1 truncate text-[10px] capitalize text-slate-500 dark:text-slate-400">{claim.item.reportType} item · {claim.status}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${claim.status === 'approved' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : claim.status === 'pending' ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{claim.status}</span></Link>)}</div> : <CompactEmpty icon={HeartHandshake} title="No claims submitted" description="Your ownership requests will appear here." />}
      </Section>

      <Section id="dashboard-browse-title" title="Browse items" description="Recently approved reports shared by the campus." to="/student/browse-items" linkLabel="Browse all">
        {loading && dashboard.browseItems == null ? <LoadingPanel label="Loading campus reports…" /> : errors.browseItems ? <RequestError label="Campus reports" /> : dashboard.browseItems?.length ? <div className="grid gap-2.5 p-3 sm:grid-cols-2 sm:p-4">{dashboard.browseItems.map((item) => <Link key={item.id} to={itemPath(item.id)} className="min-w-0 rounded-xl border border-slate-200 p-3.5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:hover:border-blue-900 dark:hover:bg-blue-500/5"><p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{item.title}</p><p className="mt-1.5 truncate text-[10px] text-slate-500 dark:text-slate-400">{item.location.name} · {item.category.name}</p><span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[9px] font-semibold capitalize ${item.reportType === 'lost' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-300'}`}>{item.reportType}</span></Link>)}</div> : <CompactEmpty icon={Search} title="No reports to browse yet" description="Approved campus reports will appear here." />}
      </Section>
    </div>

    <Section id="dashboard-profile-title" title="My profile" description="Your campus account details." to="/student/profile" linkLabel="Edit profile">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div className="flex min-w-0 items-center gap-3.5"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-100 to-cyan-100 text-sm font-bold uppercase text-blue-900 ring-4 ring-blue-50 dark:from-blue-500/20 dark:to-cyan-500/20 dark:text-blue-100 dark:ring-blue-500/5">{user?.fullName?.split(/\s+/).map((part) => part[0]).slice(0, 2).join('') || 'AR'}</span><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{user?.fullName}</p><p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">{user?.email}</p><span className="mt-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold capitalize text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">{roleName}</span></div></div><Link to="/student/profile" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:bg-blue-600 dark:hover:bg-blue-500 sm:shrink-0">Edit profile<UserRound size={14} aria-hidden="true" /></Link></div>
    </Section>
  </div>
}

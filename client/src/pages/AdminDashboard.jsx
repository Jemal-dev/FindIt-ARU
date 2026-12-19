import { useEffect, useState } from 'react'
import { Activity, ArrowRight, BadgeCheck, ClipboardList, PackageCheck, ShieldAlert, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const numberFormat = new Intl.NumberFormat()

function Metric({ icon: Icon, label, value, tone, loading }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
  }
  return <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-6">
    <span className={`grid h-10 w-10 place-items-center rounded-xl ${tones[tone]}`}><Icon size={18} aria-hidden="true" /></span>
    <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
    <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white" aria-live="polite">{loading || value == null ? '—' : numberFormat.format(value)}</p>
  </article>
}

function ProgressRow({ label, count, total, tone }) {
  const percent = total ? Math.round((count / total) * 100) : 0
  const colors = { rose: 'bg-rose-500', emerald: 'bg-emerald-500', blue: 'bg-blue-600' }
  return <div>
    <div className="mb-2 flex items-center justify-between gap-4 text-xs">
      <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
      <span className="tabular-nums text-slate-500 dark:text-slate-400">{percent}% <span className="text-slate-400">({numberFormat.format(count)})</span></span>
    </div>
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-label={`${label} share`} aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
      <div className={`h-full rounded-full transition-[width] duration-700 ${colors[tone]}`} style={{ width: `${percent}%` }} />
    </div>
  </div>
}

export function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null)
  const [users, setUsers] = useState([])
  const [recentItems, setRecentItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      apiRequest('/api/admin/analytics', { signal: controller.signal }),
      apiRequest('/api/admin/users?limit=6&page=1', { signal: controller.signal }),
      apiRequest('/api/items/review-queue?reviewStatus=all&page=1&limit=6', { signal: controller.signal }),
    ]).then(([summary, accountList, reportList]) => {
      setAnalytics(summary)
      setUsers(accountList.users)
      setRecentItems(reportList.items)
    }).catch((requestError) => {
      if (requestError.name !== 'AbortError') setError(requestError.message)
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  const summary = analytics?.summary
  const inactiveUsers = Math.max(0, (analytics?.users.total ?? 0) - (analytics?.users.active ?? 0))

  return <>
    <PageHeading eyebrow="Campus administration" title="Admin dashboard" description="A current overview of reports, recoveries, claims, and campus accounts." action={<div className="flex flex-wrap gap-2"><Link to="/admin/settings" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-blue-300">Settings</Link><Link to="/admin/analytics" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-blue-600 dark:hover:bg-blue-500">Full analytics <ArrowRight size={15} /></Link></div>} />
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}

    <section aria-label="Campus summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={ClipboardList} label="Total reports" value={summary?.total_reports} tone="blue" loading={loading} />
      <Metric icon={PackageCheck} label="Resolved reports" value={summary?.resolved_reports} tone="emerald" loading={loading} />
      <Metric icon={BadgeCheck} label="Pending claims" value={analytics?.claims.pending} tone="amber" loading={loading} />
      <Metric icon={ShieldAlert} label="Inactive accounts" value={inactiveUsers} tone="rose" loading={loading} />
    </section>

    <div className="mt-5">
      <SectionCard title="Reports overview" description="Lost and found reports and approved outcomes recorded in the system.">
        {loading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading live campus statistics…</p> : summary ? <div className="space-y-5">
          <ProgressRow label="Lost items" count={summary?.lost_reports ?? 0} total={summary?.total_reports ?? 0} tone="rose" />
          <ProgressRow label="Found items" count={summary?.found_reports ?? 0} total={summary?.total_reports ?? 0} tone="emerald" />
          <ProgressRow label="Approved reports" count={summary?.approved_reports ?? 0} total={summary?.total_reports ?? 0} tone="blue" />
        </div> : <p role="status" className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Campus statistics are unavailable until the API connection is restored.</p>}
      </SectionCard>
    </div>

    <div className="mt-5">
      <SectionCard title="Recent reports" description="The latest campus reports, loaded from the verification queue." action={<Link to="/admin/verification" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300">Review reports <ArrowRight size={14} /></Link>}>
        {loading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading recent reports…</p> : recentItems.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recentItems.map((item) => <Link key={item.id} to={`/admin/items/${item.id}`} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.reportType === 'lost' ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300'}`}><PackageCheck size={16} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{item.title}</span><span className="mt-1 block truncate text-[11px] text-slate-500 dark:text-slate-400">{item.location.name} · {item.category.name} · {item.reporter.fullName}</span></span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${item.reviewStatus === 'approved' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : item.reviewStatus === 'rejected' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300'}`}>{item.reviewStatus}</span>
          </Link>)}
        </div> : <EmptyState icon={ClipboardList} title="No reports yet" description="New campus reports will appear here after users submit them." />}
      </SectionCard>
    </div>

    <div className="mt-5">
      <SectionCard title="Campus accounts" description={`${numberFormat.format(analytics?.users.total ?? 0)} registered accounts`} action={<Link to="/admin/users" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300">Manage users <ArrowRight size={14} /></Link>}>
        {loading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading campus accounts…</p> : users.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead><tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:border-slate-800"><th className="pb-3 pr-4">Name</th><th className="pb-3 pr-4">Email</th><th className="pb-3 pr-4">Role</th><th className="pb-3 pr-4">Status</th><th className="pb-3">Joined</th></tr></thead>
            <tbody>{users.map((account) => <tr key={account.id} className="border-b border-slate-50 last:border-0 dark:border-slate-800/70">
              <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-100">{account.fullName}</td>
              <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{account.email}</td>
              <td className="py-3 pr-4 capitalize text-slate-600 dark:text-slate-300">{account.role}</td>
              <td className="py-3 pr-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${account.isActive ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{account.isActive ? 'Active' : 'Inactive'}</span></td>
              <td className="py-3 text-slate-500 dark:text-slate-400">{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(account.createdAt))}</td>
            </tr>)}</tbody>
          </table>
        </div> : <EmptyState icon={UsersRound} title="No campus accounts yet" description="Accounts will appear here after community members register." />}
      </SectionCard>
    </div>

    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Link to="/admin/claims" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-card dark:border-slate-800 dark:bg-slate-900"><span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"><Activity size={18} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900 dark:text-white">Ownership claims</span><span className="mt-1 block text-xs text-slate-500">Review submitted recovery requests</span></span><ArrowRight size={15} className="text-slate-400" /></Link>
      <Link to="/admin/verification" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-card dark:border-slate-800 dark:bg-slate-900"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"><BadgeCheck size={18} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900 dark:text-white">Report verification</span><span className="mt-1 block text-xs text-slate-500">Review newly submitted reports</span></span><ArrowRight size={15} className="text-slate-400" /></Link>
      <Link to="/admin/users" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-card dark:border-slate-800 dark:bg-slate-900"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><UsersRound size={18} /></span><span><span className="block text-sm font-semibold text-slate-900 dark:text-white">User management</span><span className="mt-1 block text-xs text-slate-500">Manage campus account access</span></span><ArrowRight size={15} className="ml-auto text-slate-400" /></Link>
    </div>
  </>
}

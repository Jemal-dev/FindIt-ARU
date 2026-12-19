import { useEffect, useState } from 'react'
import { Activity, BarChart3, MapPin, PackageCheck, PackageSearch, UsersRound } from 'lucide-react'
import { apiRequest } from '../lib/api.js'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const numberFormat = new Intl.NumberFormat()
const cards = [
  ['total_reports', 'Total reports', Activity], ['lost_reports', 'Lost reports', PackageSearch],
  ['found_reports', 'Found reports', PackageCheck], ['pending_reports', 'Awaiting review', BarChart3],
]

function RankedList({ rows, empty }) {
  if (!rows.length) return <p className="py-5 text-xs text-slate-500 dark:text-slate-400">{empty}</p>
  const maximum = Math.max(1, ...rows.map((row) => row.total))
  return <div className="space-y-4">{rows.map((row) => <div key={row.name}><div className="mb-1.5 flex items-center justify-between gap-3 text-xs"><span className="truncate font-medium text-slate-700 dark:text-slate-200">{row.name}</span><span className="tabular-nums text-slate-500">{numberFormat.format(row.total)}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" style={{ width: `${Math.max(4, row.total / maximum * 100)}%` }} /></div></div>)}</div>
}

function MonthlyReportChart({ rows }) {
  const grouped = new Map()
  for (const row of rows) {
    const current = grouped.get(row.month) ?? { lost: 0, found: 0 }
    current[row.reportType] = row.total
    grouped.set(row.month, current)
  }
  const months = [...grouped.entries()]
  const maximum = Math.max(1, ...months.flatMap(([, values]) => [values.lost, values.found]))

  if (!months.length) return <EmptyState icon={BarChart3} title="No monthly data" description="Report activity will appear here when campus members create reports." />

  return <div>
    <div className="mb-4 flex flex-wrap items-center gap-4 text-[11px] font-medium text-slate-600 dark:text-slate-300" aria-hidden="true">
      <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm bg-blue-600" />Lost reports</span>
      <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm bg-cyan-500" />Found reports</span>
    </div>
    <div role="img" aria-label="Monthly lost and found report totals" className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {months.map(([month, values]) => <div key={month} className="flex min-w-0 flex-col items-center">
        <div className="flex h-40 w-full items-end justify-center gap-1.5 border-b border-slate-200 px-1 dark:border-slate-700">
          {['lost', 'found'].map((type) => <div key={type} title={`${values[type]} ${type} reports`} className={`w-1/3 max-w-7 rounded-t-md transition-[height] duration-500 ${type === 'lost' ? 'bg-blue-600' : 'bg-cyan-500'}`} style={{ height: `${Math.max(values[type] ? 6 : 0, values[type] / maximum * 100)}%` }} />)}
        </div>
        <span className="mt-2 truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">{new Intl.DateTimeFormat('en', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))}</span>
      </div>)}
    </div>
    <table className="sr-only"><caption>Monthly lost and found report totals</caption><thead><tr><th scope="col">Month</th><th scope="col">Lost reports</th><th scope="col">Found reports</th></tr></thead><tbody>{months.map(([month, values]) => <tr key={`accessible-${month}`}><th scope="row">{month}</th><td>{values.lost}</td><td>{values.found}</td></tr>)}</tbody></table>
  </div>
}

export function AdminAnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/api/admin/analytics', { signal: controller.signal }).then(setData).catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  return <>
    <PageHeading eyebrow="Campus administration" title="Analytics overview" description="Current report, account, and ownership data from the FindIt@ARU database." />
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([key, label, Icon]) => <article key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><Icon size={18} /></span><p className="mt-4 text-xs text-slate-500">{label}</p><p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">{loading || !data ? '—' : numberFormat.format(data.summary[key] ?? 0)}</p></article>)}</div>
    <div className="mt-5 grid gap-5 xl:grid-cols-2"><SectionCard title="Reports by campus location" description="Most frequently reported locations."><RankedList rows={data?.locations ?? []} empty="No report locations have been recorded yet." /></SectionCard><SectionCard title="Reports by category" description="Most frequently reported item categories."><RankedList rows={data?.categories ?? []} empty="No category activity is available yet." /></SectionCard></div>
    <div className="mt-5 grid gap-5 xl:grid-cols-3"><SectionCard title="Campus accounts" description="Current account totals from MySQL."><div className="flex items-center gap-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><UsersRound size={19} /></span><div><p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{loading ? '—' : data?.users.total ?? 0}</p><p className="text-xs text-slate-500">{data?.users.active ?? 0} active · {data?.users.admins ?? 0} administrators</p></div></div></SectionCard><SectionCard title="Ownership claims" description="Claim review progress."><div className="flex items-center gap-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"><MapPin size={19} /></span><div><p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{loading ? '—' : data?.claims.total ?? 0}</p><p className="text-xs text-slate-500">{data?.claims.pending ?? 0} pending · {data?.claims.approved ?? 0} approved</p></div></div></SectionCard><SectionCard title="Resolved reports" description="Reports marked resolved by their owners."><div className="flex items-center gap-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"><PackageCheck size={19} /></span><div><p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{loading ? '—' : data?.summary.resolved_reports ?? 0}</p><p className="text-xs text-slate-500">of {data?.summary.total_reports ?? 0} reports</p></div></div></SectionCard></div>
    <div className="mt-5"><SectionCard title="Monthly reports" description="Reported activity by type during the most recent six month window.">{loading ? <p role="status" className="py-5 text-sm text-slate-500">Loading analytics…</p> : data ? <MonthlyReportChart rows={data.monthly} /> : <p className="py-5 text-sm text-slate-500 dark:text-slate-400">Monthly analytics are unavailable until the API connection is restored.</p>}</SectionCard></div>
  </>
}

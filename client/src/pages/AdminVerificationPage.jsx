import { useEffect, useMemo, useState } from 'react'
import { BadgeCheck, Check, ChevronLeft, ChevronRight, ClipboardList, PackageCheck, PackageSearch, Search, ShieldAlert, X } from 'lucide-react'
import { apiRequest } from '../lib/api.js'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const fieldClass = 'min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
export function AdminVerificationPage() {
  const [draft, setDraft] = useState({ q: '', reviewStatus: 'pending', reportType: '', categoryId: '' })
  const [filters, setFilters] = useState({ q: '', reviewStatus: 'pending', reportType: '', categoryId: '', page: 1, limit: 20 })
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const search = useMemo(() => new URLSearchParams(Object.entries(filters).map(([key, value]) => [key, String(value)])).toString(), [filters])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      apiRequest('/api/items/categories', { signal: controller.signal }),
      apiRequest('/api/admin/analytics', { signal: controller.signal }),
    ]).then(([catalog, summary]) => { setCategories(catalog.categories); setAnalytics(summary) })
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    apiRequest(`/api/items/review-queue?${search}`, { signal: controller.signal })
      .then((result) => { setItems(result.items); setPagination(result.pagination) })
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [search])

  const review = async (item, decision) => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await apiRequest(`/api/items/${item.id}/review`, { method: 'PATCH', body: { decision } })
      setItems((current) => current.filter((row) => row.id !== item.id))
      setPagination((current) => ({ ...current, total: Math.max(0, current.total - 1) }))
      setAnalytics((current) => current ? ({ ...current, summary: { ...current.summary, pending_reports: Math.max(0, current.summary.pending_reports - 1), [`${decision}_reports`]: current.summary[`${decision}_reports`] + 1 } }) : current)
      setNotice(`“${item.title}” was ${decision}.`)
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  const summary = analytics?.summary
  const metrics = [
    [BadgeCheck, 'Pending', summary?.pending_reports, 'text-amber-600'],
    [Check, 'Approved', summary?.approved_reports, 'text-emerald-600'],
    [X, 'Rejected', summary?.rejected_reports, 'text-rose-600'],
    [ClipboardList, 'Pending claims', analytics?.claims.pending, 'text-blue-600'],
    [PackageCheck, 'Resolved', summary?.resolved_reports, 'text-blue-600'],
    [PackageSearch, 'Open reports', summary?.open_reports, 'text-slate-600'],
  ]

  return <>
    <PageHeading eyebrow="Campus administration" title="Item verification" description="Review submitted reports and check their publication status across the campus." />
    <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Report status summary">
      {metrics.map(([Icon, label, value, color]) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900"><Icon size={18} className={color} aria-hidden="true" /><p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{value ?? '—'}</p></article>)}
    </div>
    <SectionCard title="Report review queue" description={`${pagination.total} ${filters.reviewStatus === 'all' ? '' : `${filters.reviewStatus} `}report${pagination.total === 1 ? '' : 's'} in this view`}>
      <form onSubmit={(event) => { event.preventDefault(); setFilters({ ...draft, page: 1, limit: 20 }) }} className="mb-5 grid gap-2 md:grid-cols-[minmax(200px,1fr)_125px_155px_145px_auto]">
        <label className="relative"><span className="sr-only">Search campus reports</span><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className={`${fieldClass} w-full pl-9`} value={draft.q} onChange={(event) => setDraft((current) => ({ ...current, q: event.target.value }))} placeholder="Search title, description or keyword" /></label>
        <label><span className="sr-only">Filter report type</span><select className={`${fieldClass} w-full`} value={draft.reportType} onChange={(event) => setDraft((current) => ({ ...current, reportType: event.target.value }))}><option value="">All types</option><option value="lost">Lost</option><option value="found">Found</option></select></label>
        <label><span className="sr-only">Filter category</span><select className={`${fieldClass} w-full`} value={draft.categoryId} onChange={(event) => setDraft((current) => ({ ...current, categoryId: event.target.value }))}><option value="">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label><span className="sr-only">Filter status</span><select className={`${fieldClass} w-full`} value={draft.reviewStatus} onChange={(event) => setDraft((current) => ({ ...current, reviewStatus: event.target.value }))}><option value="all">All Statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="claimed">Claimed</option><option value="closed">Closed</option></select></label>
        <Button type="submit" className="min-h-10"><Search size={14} /> Search</Button>
      </form>
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {loading ? <p role="status" className="grid min-h-40 place-items-center text-sm text-slate-500">Loading reports for review…</p> : items.length ? <div className="space-y-3">
        {items.map((item) => <article key={item.id} className="grid gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800 md:grid-cols-[140px_minmax(0,1fr)_auto]">
          <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">{item.images[0] ? <img src={item.images[0].url} alt={`Submitted photo of ${item.title}`} className="h-full w-full object-cover" /> : <BadgeCheck size={25} className="text-slate-400" />}</div>
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-900 dark:text-white">{item.title}</h2><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${item.reportType === 'lost' ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300'}`}>{item.reportType}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">{item.reviewStatus}</span>{item.isClaimed && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">Claimed</span>}{item.status === 'closed' && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">Closed</span>}</div>
            <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600 dark:text-slate-400">{item.description}</p><div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500"><span>{item.category.name}</span><span>{item.location.name}</span><span>{item.eventDate}</span><span>Submitted by {item.reporter.fullName} ({item.reporter.email})</span></div>
            <div className="mt-3 flex flex-wrap gap-2">{item.images.map((image) => <a key={image.id} href={image.url} target="_blank" rel="noreferrer"><img src={image.url} alt={`Additional view of ${item.title}`} className="h-14 w-14 rounded-lg object-cover ring-1 ring-slate-200 dark:ring-slate-700" /></a>)}</div>
          </div>
          {item.reviewStatus === 'pending' && <div className="flex flex-row gap-2 md:flex-col md:items-stretch"><Button type="button" onClick={() => review(item, 'approved')} disabled={busyId === item.id}><Check size={14} /> {busyId === item.id ? 'Saving…' : 'Approve'}</Button><Button type="button" variant="secondary" onClick={() => review(item, 'rejected')} disabled={busyId === item.id}><X size={14} /> Reject</Button></div>}
        </article>)}
        <div className="flex items-center justify-end gap-3 pt-3"><Button type="button" variant="secondary" disabled={pagination.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} aria-label="Previous review page"><ChevronLeft size={15} /></Button><span className="text-xs text-slate-500">Page {pagination.page} of {Math.max(1, pagination.totalPages)}</span><Button type="button" variant="secondary" disabled={pagination.page >= pagination.totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} aria-label="Next review page"><ChevronRight size={15} /></Button></div>
      </div> : <EmptyState icon={ShieldAlert} title={`No ${filters.reviewStatus === 'all' ? '' : `${filters.reviewStatus} `}reports`} description="Try another status or adjust the report search filters." />}
    </SectionCard>
  </>
}

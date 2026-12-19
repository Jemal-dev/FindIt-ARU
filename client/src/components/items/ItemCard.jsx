import { ArrowRight, CalendarDays, MapPin, PackageSearch } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthProvider.jsx'

const statusStyles = {
  open: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300',
  resolved: 'bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300',
  closed: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}

export function formatItemDate(value) {
  if (!value) return 'Date not available'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

export function ItemCard({ item }) {
  const { user } = useAuth()
  const itemPath = user?.role === 'admin' ? `/admin/items/${item.id}` : user ? `/student/items/${item.id}` : `/items/${item.id}`
  const leadImage = item.images?.[0]
  return <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
    <Link to={itemPath} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500" aria-label={`View ${item.reportType} report: ${item.title}`}>
      <div className="relative aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-slate-800">
        {leadImage ? <img src={leadImage.url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.025]" /> : <div className="grid h-full w-full place-items-center bg-gradient-to-br from-slate-100 to-blue-50 text-blue-800/70 dark:from-slate-800 dark:to-slate-900 dark:text-blue-300/70"><PackageSearch size={35} strokeWidth={1.5} aria-hidden="true" /></div>}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] shadow-sm ${item.reportType === 'lost' ? 'bg-amber-50 text-amber-900' : 'bg-blue-50 text-blue-900'}`}>{item.reportType}</span>
        <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize shadow-sm ${item.reviewStatus === 'pending' ? 'bg-amber-50 text-amber-800' : item.reviewStatus === 'rejected' ? 'bg-rose-50 text-rose-800' : statusStyles[item.status] ?? statusStyles.closed}`}>{item.reviewStatus === 'pending' ? 'Pending review' : item.reviewStatus === 'rejected' ? 'Needs update' : item.status}</span>
      </div>
      <div className="p-4 pb-3 sm:p-4">
        <div className="flex items-start justify-between gap-3"><h2 className="line-clamp-1 text-base font-semibold text-slate-900 transition group-hover:text-blue-800 dark:text-white dark:group-hover:text-blue-300">{item.title}</h2><span className="shrink-0 text-[10px] font-medium text-slate-400">#{item.id}</span></div>
        <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-slate-600 dark:text-slate-400">{item.description}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin size={13} className="shrink-0 text-blue-700 dark:text-blue-300" /><span className="truncate">{item.location.name}</span></span>
          <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} className="text-blue-700 dark:text-blue-300" />{formatItemDate(item.eventDate)}</span>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">{item.category.name}</p>
        {item.keywords && <p className="mt-2 line-clamp-1 text-[10px] text-slate-400">{item.keywords.split(',').map((word) => `#${word.trim()}`).join('  ')}</p>}
      </div>
    </Link>
    <div className="mt-auto px-4 pb-4"><Link to={itemPath} className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/25 dark:bg-blue-600 dark:hover:bg-blue-500">View Details <ArrowRight size={14} aria-hidden="true" /></Link></div>
  </article>
}

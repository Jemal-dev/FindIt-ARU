import { PackageSearch } from 'lucide-react'
import { EmptyState } from '../EmptyState.jsx'
import { ItemCard } from './ItemCard.jsx'

export function ItemGrid({ items, loading, error, emptyTitle = 'No reports found', emptyDescription = 'Try adjusting the filters, or check back later.' }) {
  if (loading) return <div className="grid min-h-60 place-items-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400" role="status" aria-live="polite"><span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-700 border-t-transparent dark:border-blue-300 dark:border-t-transparent" />Loading reportsâ€¦</div></div>
  if (error) return <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>
  if (!items.length) return <EmptyState icon={PackageSearch} title={emptyTitle} description={emptyDescription} />
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map((item) => <ItemCard key={item.id} item={item} />)}</div>
}

import { RotateCcw, Search } from 'lucide-react'
import { Button } from '../Button.jsx'

const selectClass = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'

export function ItemFilters({ values, onChange, onSubmit, onClear, categories, locations, fixedReportType = '', compact = false }) {
  const foundOnly = fixedReportType === 'found'
  const update = (event) => onChange((current) => ({ ...current, [event.target.name]: event.target.value }))

  if (compact) return <form onSubmit={onSubmit} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-3.5">
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_150px_132px]">
      <label className="relative"><span className="sr-only">Search items by title, description or keywords</span><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" value={values.q} onChange={update} maxLength={100} placeholder="Search by title, description..." className={`${selectClass} min-h-10 py-2 pl-9`} /></label>
      <Button type="submit" className="min-h-10 px-4">Search</Button>
      <label><span className="sr-only">Filter by category</span><select name="categoryId" value={values.categoryId} onChange={update} className={`${selectClass} min-h-10 py-2`}><option value="">All Categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label><span className="sr-only">Filter by report type</span><select name="reportType" value={values.reportType} onChange={update} className={`${selectClass} min-h-10 py-2`}><option value="">All Types</option><option value="lost">Lost</option><option value="found">Found</option></select></label>
    </div>
    <details className="mt-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
      <summary className="w-fit cursor-pointer text-xs font-semibold text-slate-500 transition hover:text-blue-800 dark:text-slate-400 dark:hover:text-blue-300">More filters</summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label><span className="sr-only">Filter by campus location</span><select name="locationId" value={values.locationId} onChange={update} className={selectClass}><option value="">All locations</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
        <label><span className="sr-only">Filter by status</span><select name="status" value={values.status} onChange={update} className={selectClass}><option value="">All statuses</option><option value="open">Open</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label>
        <Button type="button" variant="subtle" className="px-3" onClick={onClear}><RotateCcw size={15} /> Clear filters</Button>
      </div>
    </details>
  </form>

  return <form onSubmit={onSubmit} className={`rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900 ${foundOnly ? 'p-3 sm:p-3.5' : 'p-4 sm:p-5'}`}>
    <div className={`grid gap-2.5 ${foundOnly ? 'sm:grid-cols-[minmax(0,1fr)_170px_145px_auto_auto]' : 'sm:grid-cols-2 xl:grid-cols-[1.5fr_repeat(4,minmax(125px,1fr))_auto_auto]'}`}>
      <label className={`relative ${foundOnly ? '' : 'sm:col-span-2 xl:col-span-1'}`}><span className="sr-only">Search reports</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" value={values.q} onChange={update} maxLength={100} placeholder={foundOnly ? 'Search found items…' : 'Search titles, details, places…'} className={`${selectClass} pl-9`} /></label>
      {!foundOnly && <label><span className="sr-only">Report type</span><select name="reportType" value={values.reportType} onChange={update} className={selectClass}><option value="">Lost & found</option><option value="lost">Lost items</option><option value="found">Found items</option></select></label>}
      <label><span className="sr-only">Category</span><select name="categoryId" value={values.categoryId} onChange={update} className={selectClass}><option value="">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label><span className="sr-only">Report status</span><select name="status" value={values.status} onChange={update} className={selectClass}><option value="">All statuses</option><option value="open">Open</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label>
      {!foundOnly && <label><span className="sr-only">Campus location</span><select name="locationId" value={values.locationId} onChange={update} className={selectClass}><option value="">All locations</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>}
      <Button type="submit" className="px-4"><Search size={15} /> {foundOnly ? 'Search' : 'Apply'}</Button>
      <Button type="button" variant="subtle" className="px-3" onClick={onClear} aria-label="Clear all filters"><RotateCcw size={15} /> <span className="xl:hidden">Clear</span></Button>
      {foundOnly && <details className="rounded-xl border border-slate-200 px-3 dark:border-slate-700 sm:col-span-5"><summary className="cursor-pointer py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">Location filter</summary><label className="block pb-3"><span className="sr-only">Campus location</span><select name="locationId" value={values.locationId} onChange={update} className={selectClass}><option value="">All locations</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label></details>}
    </div>
  </form>
}

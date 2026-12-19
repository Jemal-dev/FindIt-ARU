import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, FilePlus2, Search } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { ActionLink } from '../components/Button.jsx'
import { ItemFilters } from '../components/items/ItemFilters.jsx'
import { ItemGrid } from '../components/items/ItemGrid.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { useAuth } from '../components/AuthProvider.jsx'

const emptyFilters = { q: '', reportType: '', categoryId: '', locationId: '', status: '' }
const getReportType = (search) => {
  const value = new URLSearchParams(search).get('reportType')
  return value === 'lost' || value === 'found' ? value : ''
}

export function ItemsPage({ mine = false }) {
  const routeLocation = useLocation()
  const [draft, setDraft] = useState(() => ({ ...emptyFilters, reportType: getReportType(routeLocation.search) }))
  const [filters, setFilters] = useState(() => ({ ...emptyFilters, reportType: getReportType(routeLocation.search), page: 1 }))
  const [categories, setCategories] = useState([])
  const [locations, setLocations] = useState([])
  const [catalogError, setCatalogError] = useState('')
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice] = useState(routeLocation.state?.notice ?? '')
  const { user } = useAuth()
  const isBrowsePage = routeLocation.pathname.endsWith('/browse-items')
  const filterKey = useMemo(() => new URLSearchParams(Object.entries(filters).map(([key, value]) => [key, String(value)])).toString(), [filters])

  useEffect(() => {
    const reportType = getReportType(routeLocation.search)
    setDraft({ ...emptyFilters, reportType })
    setFilters({ ...emptyFilters, reportType, page: 1, limit: 20 })
  }, [routeLocation.pathname, routeLocation.search])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      apiRequest('/api/items/categories', { signal: controller.signal }),
      apiRequest('/api/items/locations', { signal: controller.signal }),
    ]).then(([categoryResponse, locationResponse]) => {
      setCategories(categoryResponse.categories)
      setLocations(locationResponse.locations)
    }).catch((requestError) => {
      if (requestError.name !== 'AbortError') setCatalogError(requestError.message)
    })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const endpoint = mine ? '/api/items/mine' : '/api/items'
    apiRequest(`${endpoint}?${filterKey}`, { signal: controller.signal })
      .then((result) => {
        setItems(result.items)
        setPagination(result.pagination)
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [filterKey, mine])

  const applyFilters = (event) => {
    event.preventDefault()
    setFilters({ ...draft, page: 1, limit: 20 })
  }

  const clearFilters = () => {
    const reportType = getReportType(routeLocation.search)
    setDraft({ ...emptyFilters, reportType })
    setFilters({ ...emptyFilters, reportType, page: 1, limit: 20 })
  }

  const fixedReportType = mine ? '' : getReportType(routeLocation.search)

  return <>
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div>}
    <PageHeading eyebrow={isBrowsePage ? undefined : mine ? 'Your activity' : 'Campus reports'} title={isBrowsePage ? 'Browse Items' : mine ? 'My reports' : fixedReportType === 'found' ? 'Found Items' : 'Lost & found reports'} description={isBrowsePage ? undefined : mine ? 'Keep track of the items you have reported to the campus community.' : fixedReportType === 'found' ? 'Browse real items reported as found by the Arsi University community.' : 'Browse real lost and found reports shared by the Arsi University community.'} action={mine ? <ActionLink to={user ? '/student/browse-items' : '/items'} variant="secondary"><Search size={15} /> Browse all reports</ActionLink> : fixedReportType ? undefined : user ? <div className="flex flex-wrap gap-2"><ActionLink to="/student/reports/new/lost" variant="secondary">Report lost</ActionLink><ActionLink to="/student/reports/new/found">Report found <FilePlus2 size={15} /></ActionLink></div> : <ActionLink to="/login" variant="secondary">Sign in to report</ActionLink>} />
    <ItemFilters compact={isBrowsePage} values={draft} onChange={setDraft} onSubmit={applyFilters} onClear={clearFilters} categories={categories} locations={locations} fixedReportType={fixedReportType} />
    {catalogError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">Could not load category and location filters: {catalogError}</p>}
    <div className="mb-4 mt-6 flex items-center justify-between gap-3"><p className="text-xs font-medium text-slate-500 dark:text-slate-400" aria-live="polite">{loading ? 'Loading reports…' : `${pagination.total} ${fixedReportType === 'found' ? (pagination.total === 1 ? 'found item' : 'found items') : pagination.total === 1 ? 'report' : 'reports'}`}</p>{pagination.totalPages > 1 && <div className="flex items-center gap-2"><button type="button" onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} disabled={filters.page <= 1 || loading} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300" aria-label="Previous page"><ArrowLeft size={15} /></button><span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">{pagination.page} / {pagination.totalPages}</span><button type="button" onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} disabled={filters.page >= pagination.totalPages || loading} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300" aria-label="Next page"><ArrowRight size={15} /></button></div>}</div>
    <ItemGrid items={items} loading={loading} error={error} emptyTitle={mine ? 'You have not shared a report yet' : fixedReportType === 'found' ? 'No found items yet' : 'No campus reports yet'} emptyDescription={mine ? 'When you report a lost or found item, it will appear here.' : fixedReportType === 'found' ? 'Found items shared by the campus community will appear here.' : 'There are no reports matching this view. Try changing the filters or check back later.'} />
    {mine && !loading && !items.length && !filters.q && !filters.reportType && !filters.categoryId && !filters.locationId && !filters.status && <div className="mt-4 text-center"><Link to="/student/reports/new/lost" className="text-xs font-semibold text-blue-800 hover:underline dark:text-blue-300">Create a lost item report</Link><span className="mx-2 text-slate-300">Â·</span><Link to="/student/reports/new/found" className="text-xs font-semibold text-blue-800 hover:underline dark:text-blue-300">Register a found item</Link></div>}
  </>
}

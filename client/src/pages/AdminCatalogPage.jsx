import { useCallback, useEffect, useState } from 'react'
import { MapPin, Plus, Tags } from 'lucide-react'
import { apiRequest } from '../lib/api.js'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const inputClass = 'min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'

export function AdminCatalogPage() {
  const [tab, setTab] = useState('category')
  const [name, setName] = useState('')
  const [data, setData] = useState({ categories: [], locations: [] })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback((signal) => {
    setLoading(true); setError('')
    apiRequest('/api/admin/catalog', { signal }).then(setData).catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message) }).finally(() => { if (!signal?.aborted) setLoading(false) })
  }, [])
  useEffect(() => { const controller = new AbortController(); load(controller.signal); return () => controller.abort() }, [load])

  const createValue = async (event) => {
    event.preventDefault(); setError(''); setNotice('')
    const normalizedName = name.trim().replace(/\s+/g, ' ')
    const maxLength = tab === 'category' ? 80 : 160
    if (normalizedName.length < 2 || normalizedName.length > maxLength) {
      setError(`${tab === 'category' ? 'Category' : 'Campus location'} names must be between 2 and ${maxLength} characters.`)
      return
    }
    if (saving) return
    setSaving(true)
    try {
      const { value } = await apiRequest(`/api/admin/catalog/${tab}`, { method: 'POST', body: { name: normalizedName } })
      setData((current) => ({ ...current, [tab === 'category' ? 'categories' : 'locations']: [...current[tab === 'category' ? 'categories' : 'locations'], value].sort((left, right) => left.name.localeCompare(right.name)) }))
      setNotice(`${tab === 'category' ? 'Category' : 'Campus location'} added.`); setName('')
    } catch (requestError) { setError(requestError.message) } finally { setSaving(false) }
  }

  const toggle = async (entry) => {
    setBusyId(entry.id); setError(''); setNotice('')
    try {
      const { value } = await apiRequest(`/api/admin/catalog/${tab}/${entry.id}/status`, { method: 'PATCH', body: { isActive: !entry.isActive } })
      const key = tab === 'category' ? 'categories' : 'locations'
      setData((current) => ({ ...current, [key]: current[key].map((row) => row.id === entry.id ? { ...row, isActive: value.isActive } : row) }))
      setNotice(`${entry.name} is now ${value.isActive ? 'active' : 'inactive'}.`)
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  const key = tab === 'category' ? 'categories' : 'locations'
  const entries = data[key]

  return <>
    <PageHeading eyebrow="Campus administration" title="Campus directory" description="Manage the category choices and campus locations available in item reports." />
    <div className="mb-5 flex gap-2" role="tablist" aria-label="Campus catalog types">{[['category', 'Categories', Tags], ['location', 'Locations', MapPin]].map(([value, label, Icon]) => <button key={value} role="tab" aria-selected={tab === value} type="button" onClick={() => setTab(value)} className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold transition ${tab === value ? 'bg-blue-700 text-white dark:bg-blue-500' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}><Icon size={15} />{label}</button>)}</div>
    <SectionCard title={tab === 'category' ? 'Report categories' : 'Campus locations'} description={`${entries.length} ${tab === 'category' ? 'categories' : 'locations'} configured`}>
      <form onSubmit={createValue} className="mb-5 flex flex-col gap-2 sm:flex-row"><label htmlFor="catalog-name" className="sr-only">{tab === 'category' ? 'New category name' : 'New campus location'}</label><input id="catalog-name" maxLength={tab === 'category' ? 80 : 160} value={name} onChange={(event) => setName(event.target.value)} aria-describedby="catalog-name-help" className={`${inputClass} flex-1`} placeholder={tab === 'category' ? 'Add a category name' : 'Add a campus location'} /><Button type="submit" disabled={saving}><Plus size={15} /> {saving ? 'Adding…' : `Add ${tab}`}</Button></form>
      <p id="catalog-name-help" className="-mt-3 mb-4 text-[11px] text-slate-500 dark:text-slate-400">Enter a unique {tab === 'category' ? 'category' : 'campus location'} name with 2–{tab === 'category' ? 80 : 160} characters, then select Add {tab}.</p>
      {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}{error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {loading ? <p role="status" className="grid min-h-40 place-items-center text-sm text-slate-500">Loading campus directory…</p> : entries.length ? <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead><tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:border-slate-800"><th className="pb-3 pr-4">Name</th>{tab === 'category' && <th className="pb-3 pr-4">Slug</th>}<th className="pb-3 pr-4">Status</th><th className="pb-3 text-right">Action</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id} className="border-b border-slate-50 last:border-0 dark:border-slate-800/70"><td className="py-3 pr-4 font-semibold text-slate-800 dark:text-slate-100">{entry.name}</td>{tab === 'category' && <td className="py-3 pr-4 font-mono text-[11px] text-slate-500">{entry.slug}</td>}<td className="py-3 pr-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${entry.isActive ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>{entry.isActive ? 'Active' : 'Inactive'}</span></td><td className="py-3 text-right"><Button type="button" variant="secondary" className="!min-h-9 !px-3 !py-1.5 !text-[11px]" disabled={busyId === entry.id} onClick={() => toggle(entry)}>{busyId === entry.id ? 'Saving…' : entry.isActive ? 'Deactivate' : 'Activate'}</Button></td></tr>)}</tbody></table></div> : <EmptyState icon={tab === 'category' ? Tags : MapPin} title={`No ${tab}s configured`} description="Add a value above to make it available in item reports." />}
    </SectionCard>
  </>
}

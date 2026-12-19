import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Check, HeartHandshake, MapPin, Pencil, Trash2, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { ActionLink, Button } from '../components/Button.jsx'
import { formatItemDate } from '../components/items/ItemCard.jsx'
import { useAuth } from '../components/AuthProvider.jsx'

export function ItemDetailsPage() {
  const { itemId } = useParams()
  const routeLocation = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const browsePath = user?.role === 'admin' ? '/admin/browse-items' : user ? '/student/browse-items' : '/items'
  const [item, setItem] = useState(null)
  const [isOwner, setIsOwner] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(routeLocation.state?.notice ?? '')
  const [claimOpen, setClaimOpen] = useState(false)
  const [claimMessage, setClaimMessage] = useState('')
  const [claimContact, setClaimContact] = useState('')
  const [claimBusy, setClaimBusy] = useState(false)
  const [claimError, setClaimError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setIsOwner(false)
    setItem(null)
    const load = async () => {
      try {
        if (user) {
          try {
            const owned = await apiRequest(`/api/items/mine/${itemId}`, { signal: controller.signal })
            setItem(owned.item)
            setIsOwner(true)
            return
          } catch (ownershipError) {
            if (ownershipError.name === 'AbortError') return
            if (ownershipError.status === 401) throw ownershipError
            if (![403, 404].includes(ownershipError.status)) throw ownershipError
          }
        }
        const { item: publicItem } = await apiRequest(`/api/items/${itemId}`, { signal: controller.signal })
        setItem(publicItem)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message)
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }
    load()
    return () => controller.abort()
  }, [itemId, user?.id])

  const deleteReport = async () => {
    if (!window.confirm('Delete this report and its uploaded photos? This cannot be undone.')) return
    setBusy(true)
    setError('')
    try {
      await apiRequest(`/api/items/${item.id}`, { method: 'DELETE' })
      navigate('/student/reports', { replace: true, state: { notice: 'Your report has been deleted.' } })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const removePhoto = async (imageId) => {
    if (!window.confirm('Remove this photo from the report?')) return
    setBusy(true)
    setError('')
    try {
      const result = await apiRequest(`/api/items/${item.id}/images/${imageId}`, { method: 'DELETE' })
      setItem(result.item)
      setNotice('Photo removed.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const submitClaim = async (event) => {
    event.preventDefault()
    setClaimBusy(true)
    setClaimError('')
    try {
      await apiRequest(`/api/items/${item.id}/claims`, { method: 'POST', body: { message: claimMessage, contactInfo: claimContact } })
      setClaimOpen(false)
      setClaimMessage('')
      setNotice('Your ownership claim was sent to the finder.')
    } catch (requestError) { setClaimError(requestError.message) } finally { setClaimBusy(false) }
  }

  if (loading) return <div className="grid min-h-72 place-items-center text-sm font-medium text-slate-500 dark:text-slate-400" role="status">Loading item detailsâ€¦</div>
  if (error && !item) return <div className="mx-auto max-w-2xl py-16 text-center"><div role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</div><Link to={browsePath} className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-blue-800 dark:text-blue-300"><ArrowLeft size={14} /> Browse reports</Link></div>
  if (!item) return null

  return <div className="mx-auto max-w-5xl">
    <Link to={isOwner ? '/student/reports' : browsePath} className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-blue-800 dark:text-slate-400 dark:hover:text-blue-300"><ArrowLeft size={14} /> {isOwner ? 'My reports' : 'All reports'}</Link>
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div>}
    {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>}
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
        <div className="grid min-h-72 grid-cols-2 gap-2 bg-slate-100 p-2 dark:bg-slate-950 sm:min-h-[440px]">{item.images.length ? item.images.map((image) => <div key={image.id} className="group relative overflow-hidden rounded-2xl bg-slate-200 dark:bg-slate-800"><a href={image.url} target="_blank" rel="noreferrer" aria-label="Open item photo"><img src={image.url} alt={`Photo of ${item.title}`} className="h-full min-h-40 w-full object-cover" /></a>{isOwner && <button type="button" onClick={() => removePhoto(image.id)} disabled={busy} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-slate-700 shadow transition hover:text-rose-700 disabled:opacity-50 dark:bg-slate-950/90 dark:text-slate-200 dark:hover:text-rose-300" aria-label="Remove this photo"><X size={16} /></button>}</div>) : <div className="col-span-2 grid min-h-72 place-items-center rounded-2xl bg-gradient-to-br from-slate-100 to-blue-50 text-blue-800/70 dark:from-slate-800 dark:to-slate-950 dark:text-blue-300/70"><div className="text-center"><MapPin size={25} className="mx-auto" /><p className="mt-2 text-xs font-medium">No photos were added</p></div></div>}</div>
        <div className="p-6 sm:p-9">
          <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${item.reportType === 'lost' ? 'bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-blue-50 text-blue-900 dark:bg-blue-500/10 dark:text-blue-300'}`}>{item.reportType} item</span><span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">{item.status}</span>{item.reviewStatus === 'pending' && <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">Awaiting administrator review</span>}{item.reviewStatus === 'rejected' && <span className="rounded-full bg-rose-50 px-3 py-1 text-[10px] font-semibold text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">Needs an update before publishing</span>}</div>
          <h1 className="mt-5 break-words font-display text-3xl font-semibold leading-tight tracking-tight text-navy-950 dark:text-white sm:text-4xl">{item.title}</h1>
          <p className="mt-2 text-xs text-slate-400">Report #{item.id}</p>
          <div className="mt-7 grid gap-4 border-y border-slate-100 py-5 dark:border-slate-800 sm:grid-cols-2"><div className="flex items-start gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><MapPin size={17} /></span><div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Campus location</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{item.location.name}</p></div></div><div className="flex items-start gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><CalendarDays size={17} /></span><div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Date {item.reportType === 'lost' ? 'lost' : 'found'}</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{formatItemDate(item.eventDate)}</p></div></div></div>
          <div className="mt-6"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Category</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{item.category.name}</p></div>
          <div className="mt-6"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Description</p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600 dark:text-slate-300">{item.description}</p></div>
          <div className="mt-8 flex flex-wrap gap-2">{isOwner ? <><Button as={Link} to={`/student/reports/${item.id}/edit`} variant="secondary"><Pencil size={15} /> Edit report</Button><Button type="button" onClick={deleteReport} disabled={busy} className="!bg-rose-700 hover:!bg-rose-800"><Trash2 size={15} /> Delete</Button></> : <><Link to={browsePath} className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"><Check size={14} /> Shared with the campus community</Link>{item.reportType === 'found' && item.status === 'open' && (user ? <Button type="button" onClick={() => { setClaimContact(user.email); setClaimOpen(true) }}><HeartHandshake size={15} /> Claim this item</Button> : <ActionLink to="/login" state={{ from: { pathname: `/items/${item.id}` } }}><HeartHandshake size={15} /> Sign in to claim</ActionLink>)}</>}</div>
        </div>
      </div>
    </div>
    {claimOpen && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setClaimOpen(false) }}><section role="dialog" aria-modal="true" aria-labelledby="claim-heading" className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-7"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-300">Ownership verification</p><h2 id="claim-heading" className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">Claim {item.title}</h2></div><button type="button" onClick={() => setClaimOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close claim form"><X size={17} /></button></div><p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Describe a detail that helps the finder verify the item belongs to you. Your contact information is shared only with the report owner.</p>{claimError && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{claimError}</p>}<form onSubmit={submitClaim} className="mt-5 space-y-4"><div><label htmlFor="claim-message" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Ownership details</label><textarea id="claim-message" required minLength={10} maxLength={1200} value={claimMessage} onChange={(event) => setClaimMessage(event.target.value)} rows={4} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" placeholder="Describe a private identifying detail…" /></div><div><label htmlFor="claim-contact" className="text-xs font-semibold text-slate-700 dark:text-slate-200">How the finder can reach you</label><input id="claim-contact" required maxLength={254} value={claimContact} onChange={(event) => setClaimContact(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" placeholder="Email address or phone number" /></div><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setClaimOpen(false)}>Cancel</Button><Button type="submit" disabled={claimBusy || claimMessage.trim().length < 10 || claimContact.trim().length < 3}>{claimBusy ? 'Sending…' : 'Send claim'}</Button></div></form></section></div>}
  </div>
}

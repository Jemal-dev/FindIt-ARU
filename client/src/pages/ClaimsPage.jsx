import { useCallback, useEffect, useState } from 'react'
import { Check, ClipboardList, HeartHandshake, X } from 'lucide-react'
import { apiRequest } from '../lib/api.js'
import { useAuth } from '../components/AuthProvider.jsx'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

function ClaimCard({ claim, mode, onAction, busy }) {
  const reviewing = mode === 'received' || mode === 'admin'
  const cancelled = claim.status === 'cancelled'
  return <article className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold text-slate-900 dark:text-white">{claim.item.title}</p><p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{reviewing ? `Claim from ${claim.claimant.fullName}` : `Claim submitted ${new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(claim.createdAt))}`}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${claim.status === 'approved' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : claim.status === 'pending' ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{claim.status}</span></div><p className="mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300">Ownership details</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-400">{claim.message}</p>{reviewing && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Contact: <a className="font-medium text-blue-700 hover:underline dark:text-blue-300" href={`mailto:${claim.contactInfo}`}>{claim.contactInfo}</a></p>}<div className="mt-4 flex flex-wrap gap-2">{reviewing && claim.status === 'pending' && <><Button type="button" onClick={() => onAction(claim, 'approved')} disabled={busy}><Check size={14} /> Approve claim</Button><Button type="button" variant="secondary" onClick={() => onAction(claim, 'rejected')} disabled={busy}><X size={14} /> Decline</Button></>}{mode === 'mine' && claim.status === 'pending' && <Button type="button" variant="secondary" onClick={() => onAction(claim, 'cancelled')} disabled={busy}>Cancel claim</Button>}</div>{cancelled && <p className="mt-3 text-[11px] text-slate-400">This claim was cancelled.</p>}</article>
}

export function ClaimsPage({ adminOnly = false }) {
  const { user } = useAuth()
  const [tab, setTab] = useState(adminOnly ? 'admin' : 'mine')
  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const load = useCallback((signal) => {
    const path = tab === 'admin' ? '/api/admin/claims?status=pending' : `/api/claims/${tab}`
    setLoading(true); setError('')
    apiRequest(path, { signal }).then((result) => setClaims(result.claims)).catch((requestError) => {
      if (requestError.name !== 'AbortError') setError(requestError.message)
    }).finally(() => { if (!signal?.aborted) setLoading(false) })
  }, [tab])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const act = async (claim, decision) => {
    setBusyId(claim.id); setError('')
    try {
      if (decision === 'cancelled') await apiRequest(`/api/claims/${claim.id}/cancel`, { method: 'POST' })
      else await apiRequest(`${tab === 'admin' ? '/api/admin' : '/api'}/claims/${claim.id}/review`, { method: 'PATCH', body: { decision } })
      load()
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  return <>
    <PageHeading eyebrow={adminOnly ? 'Campus administration' : 'Your campus activity'} title={adminOnly ? 'Claim review' : 'Ownership claims'} description={adminOnly ? 'Review open claims submitted for found item reports.' : 'Review claims you submitted and ownership requests for items you reported as found.'} />
    {!adminOnly && <div className="mb-5 flex gap-2" role="tablist" aria-label="Claim lists">{[['mine', 'My claims'], ['received', 'Received claims']].map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={`min-h-10 rounded-xl px-4 text-xs font-semibold transition ${tab === value ? 'bg-blue-700 text-white dark:bg-blue-500' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}>{label}</button>)}</div>}
    <SectionCard title={adminOnly ? 'Pending claims' : tab === 'mine' ? 'Claims you submitted' : 'Claims for your found items'} description={loading ? 'Loading current claims…' : `${claims.length} ${claims.length === 1 ? 'claim' : 'claims'} loaded from the database`}>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {loading ? <p role="status" className="grid min-h-40 place-items-center text-sm text-slate-500">Loading claims…</p> : claims.length ? <div className="grid gap-3">{claims.map((claim) => <ClaimCard key={claim.id} claim={claim} mode={tab} busy={busyId === claim.id} onAction={act} />)}</div> : <EmptyState icon={adminOnly ? ClipboardList : HeartHandshake} title={adminOnly ? 'No pending claims' : tab === 'mine' ? 'No claims submitted yet' : 'No claims received yet'} description={adminOnly ? 'New ownership claims will appear here after a campus member submits one.' : tab === 'mine' ? 'When you find a report that may be yours, submit a claim from its detail page.' : 'Claims submitted for the found items you report will be listed here.'} />}
    </SectionCard>
  </>
}

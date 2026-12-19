import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Check, HeartHandshake, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { useAuth } from '../components/AuthProvider.jsx'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const studentItemPath = (itemId) => `/student/items/${itemId}`

function MatchReport({ report, label }) {
  return <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">{label}{report.isMine ? ' · Your report' : ''}</p>
    <Link to={studentItemPath(report.id)} className="mt-2 block text-sm font-semibold text-slate-900 hover:text-blue-700 dark:text-white dark:hover:text-blue-300">{report.title}</Link>
    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{report.description}</p>
    <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-slate-500 dark:text-slate-400"><span>{report.category}</span><span>·</span><span>{report.location}</span><span>·</span><span>{report.eventDate}</span></div>
  </div>
}

export function MatchesPage() {
  const { user } = useAuth()
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [claimingMatch, setClaimingMatch] = useState(null)
  const [claimMessage, setClaimMessage] = useState('')
  const [claimContact, setClaimContact] = useState('')
  const [claimBusy, setClaimBusy] = useState(false)
  const [claimError, setClaimError] = useState('')
  const [claimedMatches, setClaimedMatches] = useState([])

  const load = useCallback((signal) => {
    setLoading(true); setError('')
    apiRequest('/api/matches/mine', { signal }).then((result) => setMatches(result.matches)).catch((requestError) => {
      if (requestError.name !== 'AbortError') setError(requestError.message)
    }).finally(() => { if (!signal?.aborted) setLoading(false) })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const respond = async (match, decision) => {
    setBusyId(match.id); setError('')
    try {
      const { match: updated } = await apiRequest(`/api/matches/${match.id}`, { method: 'PATCH', body: { decision } })
      setMatches((current) => current.map((item) => item.id === updated.id ? { ...item, status: updated.status } : item))
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  const submitClaim = async (event) => {
    event.preventDefault()
    if (!claimingMatch) return
    setClaimBusy(true); setClaimError('')
    try {
      await apiRequest(`/api/items/${claimingMatch.found.id}/claims`, { method: 'POST', body: { message: claimMessage, contactInfo: claimContact } })
      setClaimedMatches((current) => [...current, claimingMatch.id])
      setClaimingMatch(null); setClaimMessage('')
    } catch (requestError) { setClaimError(requestError.message) } finally { setClaimBusy(false) }
  }

  return <>
    <PageHeading eyebrow="Conventional matching" title="Possible matches" description="Suggestions are ranked from report categories, text details, campus locations, and dates. Check both reports before deciding." />
    <SectionCard title="Suggested connections" description={loading ? 'Checking saved match suggestions…' : `${matches.length} possible ${matches.length === 1 ? 'match' : 'matches'} found for your reports`}>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {loading ? <p role="status" className="grid min-h-40 place-items-center text-sm text-slate-500">Loading possible matches…</p> : matches.length ? <div className="grid gap-4 lg:grid-cols-2">{matches.map((match) => <article key={match.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-900 dark:bg-blue-500/10 dark:text-blue-200"><Sparkles size={14} /> {match.score}% detail overlap</div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">{match.status}</span></div>
        <div className="grid gap-3 sm:grid-cols-2"><MatchReport report={match.lost} label="Lost report" /><MatchReport report={match.found} label="Found report" /></div>
        {match.status === 'suggested' && (match.lost.isMine || match.found.isMine) && <div className="mt-4 flex flex-wrap gap-2"><Button type="button" onClick={() => respond(match, 'accepted')} disabled={busyId === match.id}><Check size={14} /> {busyId === match.id ? 'Saving…' : 'This could be a match'}</Button><Button type="button" variant="secondary" onClick={() => respond(match, 'rejected')} disabled={busyId === match.id}><X size={14} /> Dismiss</Button></div>}
        {!match.found.isMine && match.found.status === 'open' && <Button type="button" variant="secondary" className="mt-4" disabled={claimedMatches.includes(match.id)} onClick={() => { setClaimingMatch(match); setClaimContact(user?.email ?? ''); setClaimMessage(''); setClaimError('') }}><HeartHandshake size={14} /> {claimedMatches.includes(match.id) ? 'Claim submitted' : 'Create claim'}</Button>}
        <Link to={studentItemPath(match.lost.id)} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300">Review report details <ArrowRight size={13} /></Link>
      </article>)}</div> : <EmptyState icon={Sparkles} title="No possible matches yet" description="As suitable lost and found reports are shared, the system will compare their details and show suggestions here." />}
    </SectionCard>

    {claimingMatch && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setClaimingMatch(null) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="match-claim-heading" className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:p-7">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-300">Ownership verification</p><h2 id="match-claim-heading" className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">Create claim</h2></div><button type="button" onClick={() => setClaimingMatch(null)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close claim form"><X size={17} /></button></div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Claiming: <strong className="text-slate-800 dark:text-slate-200">{claimingMatch.found.title}</strong></p><p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Share a private identifying detail so the report owner can verify the item belongs to you.</p>
        {claimError && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{claimError}</p>}
        <form onSubmit={submitClaim} className="mt-5 space-y-4"><div><label htmlFor="match-claim-message" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Ownership details</label><textarea id="match-claim-message" required minLength={10} maxLength={1200} value={claimMessage} onChange={(event) => setClaimMessage(event.target.value)} rows={3} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" placeholder="Explain why this item belongs to you…" /></div>
          <div><label htmlFor="match-claim-contact" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Contact information</label><input id="match-claim-contact" required minLength={3} maxLength={254} value={claimContact} onChange={(event) => setClaimContact(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white" placeholder="Email or phone number" /></div>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setClaimingMatch(null)}>Cancel</Button><Button type="submit" disabled={claimBusy || claimMessage.trim().length < 10 || claimContact.trim().length < 3}>{claimBusy ? 'Submitting…' : 'Submit claim'}</Button></div>
        </form>
      </section>
    </div>}
  </>
}

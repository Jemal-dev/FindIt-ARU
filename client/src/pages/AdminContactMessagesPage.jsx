import { useEffect, useState } from 'react'
import { AtSign, Check, ChevronDown, ChevronLeft, ChevronRight, Inbox, LoaderCircle, Phone, Search, X } from 'lucide-react'
import { apiRequest } from '../lib/api.js'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const fieldClass = 'min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'

export function AdminContactMessagesPage() {
  const [status, setStatus] = useState('new')
  const [messages, setMessages] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const query = new URLSearchParams({ status, page: String(pagination.page), limit: '20' })
    apiRequest(`/api/admin/contact-messages?${query}`, { signal: controller.signal })
      .then((result) => { setMessages(result.messages); setPagination(result.pagination) })
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [status, pagination.page])

  const changeStatus = async (message, nextStatus) => {
    setBusyId(message.id)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/api/admin/contact-messages/${message.id}/status`, { method: 'PATCH', body: { status: nextStatus } })
      setMessages((current) => current.filter((entry) => entry.id !== message.id))
      setPagination((current) => ({ ...current, total: Math.max(0, current.total - 1) }))
      setNotice(`Message from ${message.name} marked ${nextStatus}.`)
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  const changeFilter = (event) => {
    setStatus(event.target.value)
    setPagination((current) => ({ ...current, page: 1 }))
  }

  return <>
    <PageHeading eyebrow="Campus administration" title="Contact messages" description="Review messages submitted through the public FindIt@ARU support page." />
    <SectionCard title="Support inbox" description={`${pagination.total} ${pagination.total === 1 ? 'message' : 'messages'} in this queue`}>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-xs"><span className="sr-only">Filter messages by status</span><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><select value={status} onChange={changeFilter} className={`${fieldClass} w-full appearance-none pl-9 pr-9`}><option value="new">New messages</option><option value="read">Read messages</option><option value="closed">Closed messages</option><option value="">All messages</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></label>
        {notice && <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{notice}</p>}
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {loading ? <div className="grid min-h-48 place-items-center text-sm text-slate-500" role="status"><span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" />Loading inbox…</span></div> : messages.length ? <div className="grid gap-3">
        {messages.map((message) => <article key={message.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-slate-900 dark:text-white">{message.subject}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${message.status === 'new' ? 'bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300' : message.status === 'read' ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{message.status}</span></div><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">From {message.name} · {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(message.createdAt))}</p></div>
            {message.status !== 'closed' && <button type="button" disabled={busyId === message.id} onClick={() => changeStatus(message, message.status === 'new' ? 'read' : 'closed')} className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:border-blue-900 dark:hover:bg-blue-500/10 dark:hover:text-blue-300">{busyId === message.id ? <LoaderCircle size={14} className="animate-spin" /> : message.status === 'new' ? <Check size={14} /> : <X size={14} />}{message.status === 'new' ? 'Mark read' : 'Close message'}</button>}
          </div>
          <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700 dark:text-slate-300">{message.message}</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800"><a href={`mailto:${message.email}`} className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:underline dark:text-blue-300"><AtSign size={13} />{message.email}</a>{message.phone && <a href={`tel:${message.phone}`} className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:underline dark:text-blue-300"><Phone size={13} />{message.phone}</a>}</div>
        </article>)}
      </div> : <EmptyState icon={Inbox} title="No messages in this queue" description="New messages submitted through Contact and Support will appear here." />}
      {pagination.totalPages > 1 && <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800"><p className="text-xs text-slate-500">Page {pagination.page} of {pagination.totalPages}</p><div className="flex gap-2"><button type="button" disabled={pagination.page <= 1 || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))} aria-label="Previous page" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><ChevronLeft size={16} /></button><button type="button" disabled={pagination.page >= pagination.totalPages || loading} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))} aria-label="Next page" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><ChevronRight size={16} /></button></div></div>}
    </SectionCard>
  </>
}

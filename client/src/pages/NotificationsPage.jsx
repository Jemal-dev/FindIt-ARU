import { useCallback, useEffect, useState } from 'react'
import { Bell, CheckCheck, ClipboardList, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

function destination(notification) {
  if (notification.relatedMatchId) return '/student/matches'
  if (notification.relatedClaimId) return '/student/claims'
  return notification.relatedItemId ? `/student/items/${notification.relatedItemId}` : '/student/notifications'
}

export function NotificationsPage() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback((signal) => {
    setLoading(true); setError('')
    apiRequest('/api/notifications/mine', { signal }).then((result) => {
      setNotifications(result.notifications)
      setUnreadCount(result.unreadCount)
    }).catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message) })
      .finally(() => { if (!signal?.aborted) setLoading(false) })
  }, [])

  useEffect(() => {
    const controller = new AbortController(); load(controller.signal)
    return () => controller.abort()
  }, [load])

  const markAllRead = async () => {
    setBusy(true); setError('')
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' })
      setNotifications((current) => current.map((entry) => ({ ...entry, readAt: entry.readAt ?? new Date().toISOString() })))
      setUnreadCount(0)
    } catch (requestError) { setError(requestError.message) } finally { setBusy(false) }
  }

  const markRead = async (notification) => {
    if (notification.readAt) return
    try {
      await apiRequest(`/api/notifications/${notification.id}/read`, { method: 'PATCH' })
      setNotifications((current) => current.map((entry) => entry.id === notification.id ? { ...entry, readAt: new Date().toISOString() } : entry))
      setUnreadCount((count) => Math.max(0, count - 1))
    } catch (requestError) { setError(requestError.message) }
  }

  return <>
    <PageHeading eyebrow="Your campus activity" title="Notifications" description="Updates about ownership claims, potential matches, and reports you have shared." action={unreadCount > 0 ? <Button type="button" variant="secondary" onClick={markAllRead} disabled={busy}><CheckCheck size={15} /> {busy ? 'Saving…' : 'Mark all read'}</Button> : null} />
    <SectionCard title="Recent updates" description={`${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}`}>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {loading ? <p role="status" className="grid min-h-40 place-items-center text-sm text-slate-500">Loading notifications…</p> : notifications.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">{notifications.map((notification) => <article key={notification.id} className={`flex gap-3 py-4 first:pt-0 last:pb-0 ${notification.readAt ? 'opacity-75' : ''}`}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">{notification.relatedMatchId ? <Sparkles size={17} /> : notification.relatedClaimId ? <ClipboardList size={17} /> : <Bell size={17} />}</span><div className="min-w-0 flex-1"><Link to={destination(notification)} onClick={() => markRead(notification)} className="text-sm font-semibold text-slate-900 hover:text-blue-700 dark:text-white dark:hover:text-blue-300">{notification.title}</Link><p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">{notification.message}</p><p className="mt-2 text-[10px] text-slate-400">{new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(notification.createdAt))}</p></div>{!notification.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" aria-label="Unread" />}</article>)}</div> : <EmptyState icon={Bell} title="You are all caught up" description="New claim and match updates will appear here." />}
    </SectionCard>
  </>
}

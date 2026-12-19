import { useEffect, useState } from 'react'
import { Search, UsersRound } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { useAuth } from '../components/AuthProvider.jsx'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const roles = ['student', 'instructor', 'staff', 'admin']
const fieldClass = 'min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'

export function AdminUsersPage() {
  const location = useLocation()
  const { user: currentUser } = useAuth()
  const [draft, setDraft] = useState({ search: '', role: '', status: '' })
  const [filters, setFilters] = useState({ search: '', role: '', status: '', page: 1, limit: 20 })
  const [users, setUsers] = useState([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [selectedRoles, setSelectedRoles] = useState({})

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '').map(([key, value]) => [key, String(value)]))
    setLoading(true)
    setError('')
    apiRequest(`/api/admin/users?${params}`, { signal: controller.signal }).then((result) => {
      setUsers(result.users)
      setPagination(result.pagination)
      setSelectedRoles(Object.fromEntries(result.users.map((account) => [account.id, account.role])))
    }).catch((requestError) => {
      if (requestError.name !== 'AbortError') setError(requestError.message)
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [filters])

  const saveRole = async (account) => {
    const role = selectedRoles[account.id]
    if (role === account.role) return
    setBusyId(account.id); setError(''); setNotice('')
    try {
      const { user: updated } = await apiRequest(`/api/admin/users/${account.id}/role`, { method: 'PATCH', body: { role } })
      setUsers((current) => current.map((row) => row.id === updated.id ? { ...row, role: updated.role } : row))
      setNotice(`Role updated for ${updated.fullName}.`)
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  const toggleStatus = async (account) => {
    setBusyId(account.id); setError(''); setNotice('')
    try {
      const { user: updated } = await apiRequest(`/api/admin/users/${account.id}/status`, { method: 'PATCH', body: { isActive: !account.isActive } })
      setUsers((current) => current.map((row) => row.id === updated.id ? { ...row, isActive: updated.isActive } : row))
      setNotice(`${updated.fullName} is now ${updated.isActive ? 'active' : 'inactive'}.`)
    } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
  }

  return <>
    <PageHeading eyebrow="Campus administration" title="User management" description="Review campus accounts and manage access with role based permissions." action={<Link to="/admin/signup" className="inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white transition hover:bg-blue-800">Create admin account</Link>} />
    <SectionCard title="Campus accounts" description={`${pagination.total} ${pagination.total === 1 ? 'account' : 'accounts'} in the current result set`}>
      <form onSubmit={(event) => { event.preventDefault(); setFilters({ ...draft, page: 1, limit: 20 }) }} className="mb-5 grid gap-2 md:grid-cols-[minmax(180px,1fr)_170px_150px_auto]">
        <label className="relative"><span className="sr-only">Search by name or email</span><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className={`${fieldClass} w-full pl-9`} value={draft.search} onChange={(event) => setDraft((current) => ({ ...current, search: event.target.value }))} placeholder="Search name or email" /></label>
        <label><span className="sr-only">Filter by role</span><select className={`${fieldClass} w-full`} value={draft.role} onChange={(event) => setDraft((current) => ({ ...current, role: event.target.value }))}><option value="">All roles</option>{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
        <label><span className="sr-only">Filter by account status</span><select className={`${fieldClass} w-full`} value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <Button type="submit" className="min-h-10 px-4">Search</Button>
      </form>
      {notice && <p role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
      {loading ? <p role="status" className="grid min-h-48 place-items-center text-sm text-slate-500">Loading campus accounts…</p> : users.length ? <div>
        <div className="space-y-3 lg:hidden">{users.map((account) => <article key={account.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{account.fullName}</p><p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">{account.email}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${account.isActive ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{account.isActive ? 'Active' : 'Inactive'}</span></div>
          <p className="mt-3 text-[10px] text-slate-500 dark:text-slate-400">Joined {new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(account.createdAt))}</p>
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2"><label className="sr-only" htmlFor={`mobile-role-${account.id}`}>Role for {account.fullName}</label><select id={`mobile-role-${account.id}`} className={`${fieldClass} min-h-10`} value={selectedRoles[account.id] ?? account.role} onChange={(event) => setSelectedRoles((current) => ({ ...current, [account.id]: event.target.value }))}>{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select><Button type="button" variant="secondary" className="!min-h-10 !px-3 !text-xs" disabled={busyId === account.id || (selectedRoles[account.id] ?? account.role) === account.role} onClick={() => saveRole(account)}>{busyId === account.id ? 'Saving…' : 'Save role'}</Button></div>
          <Button type="button" variant="secondary" className="mt-2 w-full !min-h-10 !text-xs" disabled={busyId === account.id || account.id === currentUser?.id} title={account.id === currentUser?.id ? 'You cannot deactivate your own account.' : undefined} onClick={() => toggleStatus(account)}>{account.isActive ? 'Deactivate account' : 'Activate account'}</Button>
        </article>)}</div>
        <div className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[760px] text-left text-xs"><thead><tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:border-slate-800"><th className="pb-3 pr-4">Account</th><th className="pb-3 pr-4">Role</th><th className="pb-3 pr-4">Status</th><th className="pb-3 pr-4">Joined</th><th className="pb-3">Access</th></tr></thead><tbody>{users.map((account) => <tr key={account.id} className="border-b border-slate-50 last:border-0 dark:border-slate-800/70"><td className="py-3 pr-4"><p className="font-semibold text-slate-800 dark:text-slate-100">{account.fullName}</p><p className="mt-1 text-slate-500">{account.email}</p></td><td className="py-3 pr-4"><div className="flex items-center gap-2"><select aria-label={`Role for ${account.fullName}`} className={`${fieldClass} min-h-9`} value={selectedRoles[account.id] ?? account.role} onChange={(event) => setSelectedRoles((current) => ({ ...current, [account.id]: event.target.value }))}>{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select><Button type="button" variant="secondary" className="!min-h-9 !px-3 !py-1.5 !text-[11px]" disabled={busyId === account.id || (selectedRoles[account.id] ?? account.role) === account.role} onClick={() => saveRole(account)}>{busyId === account.id ? 'Saving…' : 'Save'}</Button></div></td><td className="py-3 pr-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${account.isActive ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{account.isActive ? 'Active' : 'Inactive'}</span></td><td className="py-3 pr-4 text-slate-500">{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(account.createdAt))}</td><td className="py-3"><Button type="button" variant="secondary" className="!min-h-9 !px-3 !py-1.5 !text-[11px]" disabled={busyId === account.id || account.id === currentUser?.id} title={account.id === currentUser?.id ? 'You cannot deactivate your own account.' : undefined} onClick={() => toggleStatus(account)}>{account.isActive ? 'Deactivate' : 'Activate'}</Button></td></tr>)}</tbody></table></div>
        {pagination.totalPages > 1 && <div className="mt-5 flex items-center justify-end gap-3"><Button type="button" variant="secondary" disabled={pagination.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</Button><span className="text-xs text-slate-500">Page {pagination.page} of {pagination.totalPages}</span><Button type="button" variant="secondary" disabled={pagination.page >= pagination.totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</Button></div>}</div> : <EmptyState icon={UsersRound} title="No accounts match these filters" description="Clear a filter or change the search terms to view accounts." />}
    </SectionCard>
  </>
}

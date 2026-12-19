import { useEffect, useState } from 'react'
import { BadgeCheck, LockKeyhole, Pencil, Save, UserRound } from 'lucide-react'
import { apiRequest } from '../lib/api.js'
import { useAuth } from '../components/AuthProvider.jsx'
import { Button } from '../components/Button.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'

const inputClass = 'mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white'

const activityCards = [
  { key: 'lost', label: 'Lost items', color: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200' },
  { key: 'found', label: 'Found items', color: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200' },
  { key: 'claims', label: 'Claims', color: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200' },
]

export function ProfilePage() {
  const { user, refreshUser } = useAuth()
  const [values, setValues] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '' })
  const [activity, setActivity] = useState({ lost: null, found: null, claims: null })
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [passwordError, setPasswordError] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordNotice, setPasswordNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const reportsEndpoint = user?.role === 'admin' ? '/api/admin/analytics' : '/api/items/mine?reportType=lost&limit=1'
    const foundEndpoint = user?.role === 'admin' ? '/api/claims/mine' : '/api/items/mine?reportType=found&limit=1'
    Promise.all([
      apiRequest(reportsEndpoint, { signal: controller.signal }),
      apiRequest(foundEndpoint, { signal: controller.signal }),
      user?.role === 'admin' ? Promise.resolve(null) : apiRequest('/api/claims/mine', { signal: controller.signal }),
    ]).then(([lostResult, foundResult, claimsResult]) => {
      setActivity(user?.role === 'admin'
        ? { lost: lostResult.summary.lost_reports, found: lostResult.summary.found_reports, claims: foundResult.claims.length }
        : { lost: lostResult.pagination.total, found: foundResult.pagination.total, claims: claimsResult.claims.length })
    }).catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [user?.id, user?.role])

  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setFieldErrors({}); setNotice('')
    try {
      await apiRequest('/api/auth/me', { method: 'PATCH', body: values })
      await refreshUser()
      setEditing(false)
      setNotice('Your profile has been saved.')
    } catch (requestError) { setError(requestError.message); setFieldErrors(requestError.fields ?? {}) } finally { setSaving(false) }
  }

  const changePassword = async (event) => {
    event.preventDefault(); setPasswordError(''); setPasswordNotice('')
    if (passwords.newPassword !== passwords.confirmPassword) { setPasswordError('Your new password and confirmation do not match.'); return }
    setPasswordBusy(true)
    try {
      const result = await apiRequest('/api/auth/password', { method: 'POST', body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword } })
      setPasswordNotice(result.message)
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (requestError) { setPasswordError(requestError.message) } finally { setPasswordBusy(false) }
  }

  const initials = user?.fullName?.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'AR'

  return <>
    <PageHeading eyebrow={user?.role === 'admin' ? 'Administration' : 'Your campus account'} title={user?.role === 'admin' ? 'Administrator profile' : 'My profile'} description="Manage your account details and campus activity." />
    {error && <p role="alert" className="mx-auto mb-4 max-w-3xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
    {notice && <p role="status" className="mx-auto mb-4 max-w-3xl rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionCard title="Profile overview" description="Your university account at a glance.">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-blue-100 text-lg font-bold tracking-wide text-blue-900 ring-4 ring-blue-50 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-500/5" aria-label={`${user?.fullName} initials`}>{initials}</span>
          <div className="min-w-0 flex-1"><h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">{user?.fullName}</h2><p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p><p className="mt-1 text-[10px] font-semibold capitalize tracking-wide text-blue-700 dark:text-blue-300">{user?.role}</p></div>
          <Button type="button" variant="secondary" onClick={() => { setEditing((current) => !current); setValues({ fullName: user?.fullName ?? '', email: user?.email ?? '' }); setFieldErrors({}) }}><Pencil size={14} /> {editing ? 'Cancel edit' : 'Edit profile'}</Button>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2.5 border-y border-slate-100 py-5 dark:border-slate-800 sm:gap-3.5">
          {activityCards.map(({ key, label, color }) => <div key={key} className={`rounded-xl px-3 py-4 text-center ${color}`}><p className="text-xl font-semibold tabular-nums" aria-live="polite">{loading ? <span className="inline-block h-6 w-7 animate-pulse rounded bg-current/10" aria-label="Loading" /> : activity[key]}</p><p className="mt-1 text-[10px] font-medium sm:text-xs">{label}</p></div>)}
        </div>

        {editing ? <form onSubmit={save} className="grid gap-4 pt-5 sm:grid-cols-2">
          <div><label htmlFor="profile-name" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Full name</label><input id="profile-name" required minLength={2} maxLength={120} value={values.fullName} onChange={(event) => setValues((current) => ({ ...current, fullName: event.target.value }))} className={inputClass} aria-invalid={Boolean(fieldErrors.fullName)} />{fieldErrors.fullName && <p className="mt-1 text-xs text-rose-700">{fieldErrors.fullName}</p>}</div>
          <div><label htmlFor="profile-email" className="text-xs font-semibold text-slate-700 dark:text-slate-200">University email</label><input id="profile-email" type="email" required maxLength={254} value={values.email} onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))} className={inputClass} aria-invalid={Boolean(fieldErrors.email)} />{fieldErrors.email && <p className="mt-1 text-xs text-rose-700">{fieldErrors.email}</p>}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:col-span-2"><BadgeCheck size={14} className="mr-1 inline text-blue-600" />Your role is managed by a university administrator.</p>
          <div className="sm:col-span-2"><Button type="submit" disabled={saving || values.fullName.trim() === user?.fullName && values.email.trim().toLowerCase() === user?.email}><Save size={15} /> {saving ? 'Saving…' : 'Save profile'}</Button></div>
        </form> : <div className="grid gap-4 pt-5 sm:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Full name</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{user?.fullName}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">University email</p><p className="mt-1 break-all text-sm font-medium text-slate-800 dark:text-slate-100">{user?.email}</p></div></div>}
      </SectionCard>

      <SectionCard title="Change password" description="Protect your account with a strong password.">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><LockKeyhole size={15} className="text-blue-700 dark:text-blue-300" /><span>Other active sessions will be signed out after an update.</span></div><Button type="button" variant="secondary" aria-expanded={showPasswordForm} onClick={() => { setShowPasswordForm((current) => !current); setPasswordError(''); setPasswordNotice('') }}>{showPasswordForm ? 'Hide form' : 'Show form'}</Button></div>
        {showPasswordForm && <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">{passwordNotice && <p role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{passwordNotice}</p>}{passwordError && <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{passwordError}</p>}<form onSubmit={changePassword} className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label htmlFor="current-password" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Current password</label><input id="current-password" type="password" required autoComplete="current-password" value={passwords.currentPassword} onChange={(event) => setPasswords((current) => ({ ...current, currentPassword: event.target.value }))} className={inputClass} /></div><div><label htmlFor="new-password" className="text-xs font-semibold text-slate-700 dark:text-slate-200">New password</label><input id="new-password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" value={passwords.newPassword} onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))} className={inputClass} /></div><div><label htmlFor="confirm-password" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Confirm new password</label><input id="confirm-password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" value={passwords.confirmPassword} onChange={(event) => setPasswords((current) => ({ ...current, confirmPassword: event.target.value }))} className={inputClass} /></div><div className="sm:col-span-2"><Button type="submit" variant="secondary" disabled={passwordBusy || passwords.newPassword.length < 12 || passwords.newPassword !== passwords.confirmPassword}>{passwordBusy ? 'Updating…' : 'Update password'}</Button></div></form></div>}
      </SectionCard>
    </div>
  </>
}

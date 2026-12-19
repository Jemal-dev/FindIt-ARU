import { useState } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { Button } from '../components/Button.jsx'
import { PageHeading } from '../components/PageHeading.jsx'

const inputClass = 'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100'

export function CreateAdminPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true); setError(''); setErrors({})
    try {
      const result = await apiRequest('/api/admin/users/admin', { method: 'POST', body: form })
      navigate('/admin/users', { replace: true, state: { notice: `Administrator account created for ${result.user.fullName}.` } })
    } catch (requestError) {
      setError(requestError.message)
      setErrors(requestError.fields ?? {})
    } finally { setBusy(false) }
  }

  return <>
    <PageHeading eyebrow="Campus administration" title="Create admin account" description="Add a trusted administrator to help manage FindIt@ARU." />
    <section className="mx-auto max-w-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      <header className="bg-gradient-to-r from-blue-600 to-fuchsia-600 px-6 py-5 text-white sm:px-8">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15"><ShieldCheck size={20} /></span><div><h2 className="text-lg font-semibold">Administrator details</h2><p className="mt-1 text-xs text-white/80">The account will be created with administrator access.</p></div></div>
      </header>
      <form onSubmit={submit} noValidate className="space-y-4 p-6 sm:p-8">
        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
        <div>
          <label htmlFor="fullName" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">Full name</label>
          <input id="fullName" name="fullName" autoComplete="name" required maxLength={120} value={form.fullName} onChange={update} className={inputClass} placeholder="Name as it should appear" aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? 'fullName-error' : undefined} />
          {errors.fullName && <p id="fullName-error" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{errors.fullName}</p>}
        </div>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={update} className={inputClass} placeholder="admin@arsiuniversity.edu.et" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} />
          {errors.email && <p id="email-error" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{errors.email}</p>}
        </div>
        <div>
          <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">Temporary password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={form.password} onChange={update} className={inputClass} placeholder="At least 12 characters" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : 'password-hint'} />
          <p id={errors.password ? 'password-error' : 'password-hint'} className={`mt-1 text-xs ${errors.password ? 'text-rose-700 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'}`}>{errors.password || 'Use a unique password and deliver it through a secure channel.'}</p>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/admin/users" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"><ArrowLeft size={15} /> Back to users</Link>
          <Button type="submit" disabled={busy} className="min-h-10 px-5">{busy ? 'Creating account…' : 'Create admin account'}</Button>
        </div>
      </form>
    </section>
  </>
}

import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthProvider.jsx'
import { Button } from './Button.jsx'

const inputClass = 'mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500'

function FieldError({ children, id }) {
  return children ? <p id={id} className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">{children}</p> : null
}

export function AuthForm({ mode }) {
  const registering = mode === 'register'
  const { signIn, signUp, user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ fullName: '', email: '', password: '', role: 'student' })
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />

  const update = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined, form: undefined }))
    setRequestError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setErrors({})
    setRequestError('')
    setSubmitting(true)
    try {
      const nextUser = registering
        ? await signUp({ fullName: values.fullName, email: values.email, password: values.password, role: values.role })
        : await signIn({ email: values.email, password: values.password })
      const requestedPath = location.state?.from?.pathname
      const safePath = typeof requestedPath === 'string' && requestedPath.startsWith('/') && !requestedPath.startsWith('//') ? requestedPath : null
      navigate(safePath || (nextUser.role === 'admin' ? '/admin' : '/student'), { replace: true })
    } catch (error) {
      setErrors(error.fields ?? {})
      setRequestError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return <form onSubmit={submit} noValidate className="space-y-3">
    {requestError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200" role="alert">{requestError}</div>}
    {registering && <>
      <div><label htmlFor="fullName" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Full name</label><div className="relative"><UserRound size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="fullName" name="fullName" value={values.fullName} onChange={update} autoComplete="name" required minLength={2} maxLength={120} className={`${inputClass} pl-10`} placeholder="Your name" aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? 'fullName-error' : undefined} /></div><FieldError id="fullName-error">{errors.fullName}</FieldError></div>
      <div><label htmlFor="role" className="text-xs font-semibold text-slate-700 dark:text-slate-200">I am a</label><select id="role" name="role" value={values.role} onChange={update} className={inputClass}><option value="student">Student</option><option value="instructor">Instructor</option><option value="staff">University staff</option></select><FieldError id="role-error">{errors.role}</FieldError></div>
    </>}
    <div><label htmlFor="email" className="text-xs font-semibold text-slate-700 dark:text-slate-200">University email</label><div className="relative"><Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="email" name="email" type="email" value={values.email} onChange={update} autoComplete="email" required maxLength={254} className={`${inputClass} pl-10`} placeholder="name@university.edu.et" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} /></div><FieldError id="email-error">{errors.email}</FieldError></div>
    <div><label htmlFor="password" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Password</label><div className="relative"><LockKeyhole size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="password" name="password" type={showPassword ? 'text' : 'password'} value={values.password} onChange={update} autoComplete={registering ? 'new-password' : 'current-password'} required minLength={registering ? 12 : undefined} maxLength={registering ? 72 : undefined} className={`${inputClass} pl-10 pr-11`} placeholder={registering ? 'At least 12 characters' : 'Enter your password'} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : registering ? 'password-hint' : undefined} /><button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>{registering && !errors.password && <p id="password-hint" className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Use 12 or more characters.</p>}<FieldError id="password-error">{errors.password}</FieldError></div>
    <Button type="submit" disabled={submitting || authLoading} className="!mt-4 w-full !bg-[#2563eb] !shadow-[0_8px_20px_rgba(37,99,235,.22)] hover:!bg-blue-700 focus-visible:!ring-blue-500">{authLoading ? 'Checking your sessionâ€¦' : submitting ? 'Please waitâ€¦' : registering ? 'Create account' : 'Sign in'}{!submitting && !authLoading && <ArrowRight size={16} />}</Button>
    <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">{registering ? 'Already registered?' : 'New to FindIt@ARU?'}{' '}<Link className="font-semibold text-blue-800 hover:underline dark:text-blue-300" to={registering ? '/login' : '/register'}>{registering ? 'Sign in' : 'Create an account'}</Link></p>
  </form>
}

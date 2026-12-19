import { ArrowLeft, LockKeyhole } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AuthForm } from '../components/AuthForm.jsx'

export function AuthPage({ mode }) {
  const registering = mode === 'register'

  return <main className="relative grid min-h-[100svh] place-items-center overflow-hidden bg-[#101a3a] px-4 py-8 dark:bg-slate-950 sm:px-6 sm:py-12">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(37,99,235,.24),transparent_48%),radial-gradient(ellipse_at_100%_100%,rgba(67,56,202,.2),transparent_42%)] dark:bg-[radial-gradient(ellipse_at_50%_0%,rgba(79,70,229,.18),transparent_48%),radial-gradient(ellipse_at_100%_100%,rgba(37,99,235,.14),transparent_40%)]" />
    <section className="relative w-full max-w-[400px] overflow-hidden rounded-[20px] border border-blue-100/90 bg-white p-5 shadow-[0_24px_72px_-36px_rgba(37,99,235,.45)] dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-500" />
      <div className="flex items-center justify-between gap-3">
        <Link to="/" aria-label="FindIt at Arsi University home" className="inline-flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"><img src="/assets/arsi-university-logo-new.png" alt="Arsi University emblem" className="h-full w-full object-cover" /></span>
          <span className="min-w-0"><span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">FindIt<span className="text-blue-700 dark:text-blue-300">@ARU</span></span><span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[.14em] text-slate-500 dark:text-slate-400">Arsi University</span></span>
        </Link>
        <Link to="/" className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold text-slate-500 transition hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-300"><ArrowLeft size={13} /> <span className="hidden sm:inline">Home</span></Link>
      </div>

      <div className="my-5 h-px bg-slate-100 dark:bg-slate-800" />

      <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><LockKeyhole size={16} aria-hidden="true" /></span>
      <p className="mt-4 text-[10px] font-bold uppercase tracking-[.16em] text-blue-700 dark:text-blue-300">{registering ? 'Campus community account' : 'Secure campus access'}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{registering ? 'Create your account' : 'Welcome back'}</h1>
      <p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">{registering ? 'Join the Arsi University community to report and recover belongings.' : 'Sign in to manage reports and find belongings on campus.'}</p>
      <div className="mt-5"><AuthForm mode={mode} /></div>
    </section>
  </main>
}

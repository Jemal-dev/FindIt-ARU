import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Check,
  CircleAlert,
  Database,
  LockKeyhole,
  Moon,
  Sun,
  Tags,
  UserRound,
  UsersRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../components/AuthProvider.jsx'
import { useTheme } from '../components/ThemeProvider.jsx'
import { PageHeading } from '../components/PageHeading.jsx'
import { SectionCard } from '../components/SectionCard.jsx'
import { apiRequest } from '../lib/api.js'

function SettingsLink({ to, icon: Icon, title, description }) {
  return <Link to={to} className="group flex min-h-[76px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-blue-300 hover:bg-blue-50/50 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-blue-800 dark:hover:bg-blue-500/5">
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><Icon size={17} aria-hidden="true" /></span>
    <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-slate-900 dark:text-white">{title}</span><span className="mt-1 block text-[11px] leading-4 text-slate-500 dark:text-slate-400">{description}</span></span>
    <ArrowRight size={15} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-700 dark:group-hover:text-blue-300" aria-hidden="true" />
  </Link>
}

export function SettingsPage() {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [health, setHealth] = useState(null)
  const [settings, setSettings] = useState(null)
  const [healthError, setHealthError] = useState('')
  const [checking, setChecking] = useState(false)

  const checkHealth = useCallback(async (signal) => {
    setChecking(true)
    setHealthError('')
    try {
      const response = await apiRequest('/api/admin/settings', { signal, cache: 'no-store' })
      setSettings(response.settings)
      setHealth(response.settings.services)
    } catch (error) {
      if (error.name !== 'AbortError') {
        setHealth(null)
        setSettings(null)
        setHealthError(error.message)
      }
    } finally {
      if (!signal?.aborted) setChecking(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    checkHealth(controller.signal)
    return () => controller.abort()
  }, [checkHealth])

  const profilePath = '/admin/profile'

  return <>
    <PageHeading eyebrow="Campus administration" title="System settings" description="Manage administrator security, review access controls, and check system health." />

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
      <div className="space-y-5">
        <SectionCard title="Appearance" description="Choose the display mode for this browser. Your choice is saved on this device.">
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Color theme">
            {[{ value: 'light', label: 'Light mode', detail: 'A bright, clear workspace', icon: Sun }, { value: 'dark', label: 'Dark mode', detail: 'Comfortable in low light', icon: Moon }].map(({ value, label, detail, icon: Icon }) => {
              const selected = theme === value
              return <button key={value} type="button" role="radio" aria-checked={selected} onClick={() => { if (!selected) toggleTheme() }} className={`flex min-h-[76px] items-center gap-3 rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${selected ? 'border-blue-400 bg-blue-50/70 ring-1 ring-blue-300 dark:border-blue-700 dark:bg-blue-500/10 dark:ring-blue-700' : 'border-slate-200 bg-white hover:border-blue-200 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-blue-900'}`}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-blue-800 shadow-sm dark:bg-slate-900 dark:text-blue-300"><Icon size={18} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-slate-900 dark:text-white">{label}</span><span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">{detail}</span></span>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${selected ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-400 dark:bg-blue-400 dark:text-slate-950' : 'border-slate-300 dark:border-slate-600'}`}>{selected && <Check size={12} strokeWidth={3} aria-hidden="true" />}</span>
              </button>
            })}
          </div>
        </SectionCard>

        <SectionCard title="Account and security" description="Your profile and password are managed securely through your university account.">
          <div className="grid gap-3 sm:grid-cols-2">
            <SettingsLink to={profilePath} icon={UserRound} title="Profile details" description="Update your name and university email." />
            <SettingsLink to={profilePath} icon={LockKeyhole} title="Password and sessions" description="Change your password and protect active sessions." />
          </div>
        </SectionCard>

        <SectionCard title="Campus administration" description="Shortcuts to the tools you use to operate and secure the platform.">
          <div className="grid gap-3 sm:grid-cols-2">
            <SettingsLink to="/admin/users" icon={UsersRound} title="Users and access" description="Review accounts, roles, and active status." />
            <SettingsLink to="/admin/catalog" icon={Tags} title="Categories and locations" description="Maintain report categories and campus places." />
            <SettingsLink to="/admin/verification" icon={BadgeCheck} title="Report verification" description="Review new reports before they appear publicly." />
            <SettingsLink to="/admin/analytics" icon={Activity} title="Campus activity" description="View current report and recovery metrics." />
          </div>
        </SectionCard>

        <SectionCard title="Security controls" description="Current protections applied by FindIt@ARU.">
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"><ShieldCheck size={17} /></span><div><p className="text-xs font-semibold text-slate-900 dark:text-white">Role-protected administration</p><p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">Administrator routes and management actions require an active admin account.</p></div></div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"><LockKeyhole size={17} /></span><div><p className="text-xs font-semibold text-slate-900 dark:text-white">Protected sessions and passwords</p><p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">Sessions use HTTP-only cookies with database-backed revocation. Passwords are stored as bcrypt hashes.</p></div></div>
            <Link to="/admin/profile" className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-500/10">Review password and profile <ArrowRight size={14} /></Link>
          </div>
        </SectionCard>

        <SectionCard title="Operational safeguards" description="Current server-enforced session and upload limits.">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Session lifetime</dt><dd className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{settings ? `${Math.floor(settings.security.sessionExpiresInSeconds / 60)} minutes` : checking ? 'Checking…' : 'Unavailable'}</dd><p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">HTTP-only cookie with revocable server session.</p></div>
            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Report images</dt><dd className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{settings ? `${settings.uploads.maxImagesPerReport} images · ${Math.floor(settings.uploads.maxImageSizeBytes / 1024 / 1024)} MB each` : checking ? 'Checking…' : 'Unavailable'}</dd><p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">JPEG, PNG, and WebP only. Validated by the API.</p></div>
            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800 sm:col-span-2"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Password storage</dt><dd className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{settings?.security.passwordHashing ?? (checking ? 'Checking…' : 'Unavailable')}</dd><p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">Passwords are hashed before storage and never returned by the API.</p></div>
          </dl>
        </SectionCard>
      </div>

      <div className="space-y-5">
        <SectionCard title="Service status" description="Live checks for the API and database connection." action={<button type="button" onClick={() => checkHealth()} disabled={checking} className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60 dark:text-blue-300 dark:hover:bg-blue-500/10"><RefreshCw size={13} className={checking ? 'animate-spin' : ''} />Refresh</button>}>
          {healthError ? <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"><CircleAlert size={16} className="mt-0.5 shrink-0" /><span>{healthError}</span></div> : <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"><span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"><Activity size={17} /></span><span className="flex-1"><span className="block text-xs font-semibold text-slate-900 dark:text-white">API service</span><span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">{checking ? 'Checking service…' : health?.status === 'ready' ? 'Responding normally' : 'Checking status…'}</span></span><span className={`h-2.5 w-2.5 rounded-full ${health?.status === 'ready' ? 'bg-emerald-500' : 'animate-pulse bg-amber-400'}`} aria-label={health?.status === 'ready' ? 'Available' : 'Checking'} /></div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"><span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"><Database size={17} /></span><span className="flex-1"><span className="block text-xs font-semibold text-slate-900 dark:text-white">MySQL database</span><span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">{checking ? 'Checking connection…' : health?.database === 'connected' ? 'Connected' : 'Connection unavailable'}</span></span><span className={`h-2.5 w-2.5 rounded-full ${health?.database === 'connected' ? 'bg-emerald-500' : health ? 'bg-rose-500' : 'animate-pulse bg-amber-400'}`} aria-label={health?.database === 'connected' ? 'Connected' : health ? 'Unavailable' : 'Checking'} /></div>
          </div>}
        </SectionCard>

        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50 via-white to-blue-50 p-5 dark:border-blue-900/60 dark:from-blue-950/40 dark:via-slate-900 dark:to-blue-950/30 sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-blue-700 dark:text-blue-300">Administrator account</p>
          <h2 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">{user?.fullName}</h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{user?.email}</p>
          <span className="mt-3 inline-flex rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold capitalize text-blue-800 dark:bg-blue-500/15 dark:text-blue-200">{user?.role}</span>
          <Link to={profilePath} className="mt-4 flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500">Manage account security <ArrowRight size={14} /></Link>
        </div>
      </div>
    </div>
  </>
}

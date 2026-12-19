import { useEffect, useRef, useState } from 'react'
import {
  BadgeCheck,
  BarChart3,
  Bell,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PackageCheck,
  Search,
  ShieldCheck,
  Settings2,
  Sparkles,
  Tags,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Brand } from '../components/Brand.jsx'
import { ThemeToggle } from '../components/ThemeToggle.jsx'
import { useAuth } from '../components/AuthProvider.jsx'

const studentLinks = [
  { to: '/student/reports/new', label: 'Lost/Found Items', icon: ClipboardList },
  { to: '/student/found-items?reportType=found', label: 'Found Items', icon: PackageCheck },
  { to: '/student/browse-items', label: 'Browse Items', icon: Search },
  { to: '/student/matches', label: 'My matches', icon: Sparkles },
  { to: '/student/claims', label: 'My claims', icon: HeartHandshake },
  { to: '/student/notifications', label: 'Notifications', icon: Bell },
  { to: '/student/profile', label: 'Profile', icon: UserRound },
]

const adminLinks = [
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/browse-items', label: 'Browse items', icon: Search },
  { to: '/admin/settings', label: 'Settings', icon: Settings2 },
  { to: '/admin/contact-messages', label: 'Contact messages', icon: Mail },
  { to: '/admin/claims', label: 'Claims', icon: ClipboardList },
  { to: '/admin/verification', label: 'Items Verification', icon: BadgeCheck },
  { to: '/admin/users', label: 'Users', icon: UsersRound },
  { to: '/admin/signup', label: 'SignUp', icon: ShieldCheck },
  { to: '/admin/profile', label: 'Profile', icon: UserRound },
  { to: '/admin/catalog', label: 'Campus directory', icon: Tags },
]

function routeIsCurrent(to, pathname, search) {
  if (to === '/student/found-items?reportType=found') return pathname === '/student/found-items' && new URLSearchParams(search).get('reportType') === 'found'
  if (to === '/admin/signup') return pathname === '/admin/signup' || pathname === '/admin/admins/new'
  if (to === '/student/reports/new') return pathname === to || pathname.startsWith(`${to}/`)
  return pathname === to
}

function Sidebar({ admin, memberRoleLabel, close, onSignOut, signingOut, collapsed = false, onToggleCollapse }) {
  const location = useLocation()
  const primary = admin
    ? { to: '/admin', label: 'Dashboard', icon: LayoutDashboard }
    : { to: '/student', label: 'Dashboard', icon: LayoutDashboard }
  const links = admin ? adminLinks : studentLinks

  const navItemClass = (active) => {
    if (admin) return `group relative mt-1 flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[13px] transition duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-200 ${active
      ? '!min-h-12 !rounded-[20px] !px-4 !text-sm bg-[#2563eb] font-semibold text-white shadow-[0_8px_22px_rgba(8,15,45,0.3)] ring-1 ring-inset ring-blue-300/40 before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-white'
      : 'font-medium text-white/75 hover:translate-x-0.5 hover:bg-white/[0.08] hover:text-white'}`
    return `group relative mt-1 flex min-h-11 items-center gap-3 rounded-xl border px-3.5 text-[13px] transition duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-200 ${active
      ? 'border-cyan-200/20 bg-gradient-to-r from-blue-500/30 to-cyan-400/10 font-semibold text-white shadow-[0_10px_28px_rgba(8,145,178,0.12)] before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-cyan-200'
      : 'border-transparent font-medium text-white/75 hover:translate-x-0.5 hover:border-white/10 hover:bg-white/[0.08] hover:text-white'}`
  }

  const renderLink = ({ to, label, icon: Icon }) => {
    const active = routeIsCurrent(to, location.pathname, location.search)
    return <Link
      key={to}
      onClick={close}
      to={to}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? label : undefined}
      className={`${navItemClass(active)} ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
    >
      <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
      <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{label}</span>
    </Link>
  }

  return <>
    <div className={`flex h-[76px] shrink-0 items-center gap-3 border-b border-white/15 ${collapsed ? 'justify-center px-3' : 'px-5'}`}>
      <Link to="/" aria-label="FindIt at Arsi University home" className="shrink-0 rounded-full bg-white p-0.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200">
        <img src="/assets/arsi-university-logo-new.png" alt="Arsi University emblem" className="h-11 w-11 rounded-full object-cover" />
      </Link>
      <Link to="/" className={`rounded-lg text-sm font-bold tracking-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${collapsed ? 'lg:hidden' : ''}`}>Campus L&amp;F</Link>
    </div>

    <nav aria-label={admin ? 'Administrator navigation' : `${memberRoleLabel} navigation`} className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255_/_0.25)_transparent]">
      {renderLink(primary)}
      <div className="mb-2 mt-5 border-t border-white/15 pt-3">
        <p className={`px-3.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45 ${collapsed ? 'lg:hidden' : ''}`}>{admin ? 'Manage campus' : `${memberRoleLabel} workspace`}</p>
      </div>
      {links.map(renderLink)}
    </nav>

    {admin && <div className="hidden shrink-0 border-t border-white/10 p-3 lg:block">
      <button type="button" onClick={onToggleCollapse} aria-label={collapsed ? 'Expand administrator sidebar' : 'Collapse administrator sidebar'} aria-expanded={!collapsed} className={`flex min-h-10 w-full items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'} rounded-xl text-xs font-medium text-white/65 transition hover:bg-white/[0.09] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200`}>
        {collapsed ? <ChevronRight size={17} /> : <><ChevronLeft size={17} /><span>Collapse sidebar</span></>}
      </button>
    </div>}
    <div className="shrink-0 border-t border-white/15 p-3">
      <div className={`mb-1 flex items-center rounded-xl py-2 text-[11px] font-medium text-white/65 ${collapsed ? 'justify-center px-0' : 'gap-2 px-3.5'}`}><ThemeToggle className="!h-8 !w-8 !shrink-0 !border-white/15 !bg-white/[0.08] !text-white hover:!bg-white/15" /><span className={collapsed ? 'lg:hidden' : ''}>Appearance</span></div>
      <button type="button" title={collapsed ? 'Log out' : undefined} onClick={onSignOut} disabled={signingOut} className={`flex min-h-11 w-full items-center rounded-xl text-[13px] font-medium text-white/75 transition duration-150 hover:bg-white/[0.09] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 disabled:cursor-wait disabled:opacity-60 ${collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'}`}>
        <LogOut size={17} strokeWidth={1.9} aria-hidden="true" />{!collapsed && (signingOut ? 'Signing out…' : 'Log out')}
      </button>
    </div>
  </>
}

export function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const menuTriggerRef = useRef(null)
  const mobileDrawerRef = useRef(null)
  const closeMenuRef = useRef(null)
  const location = useLocation()
  const { signOut, user } = useAuth()
  const admin = location.pathname.startsWith('/admin')
  const memberRoleLabel = user?.role === 'instructor' ? 'Instructor' : user?.role === 'staff' ? 'University staff' : 'Student'
  const [signOutError, setSignOutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (!menuOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeMenuRef.current?.focus()
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMenuOpen(false)
      }
      if (event.key !== 'Tab') return
      const focusable = mobileDrawerRef.current?.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || !mobileDrawerRef.current.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !mobileDrawerRef.current.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      document.body.style.overflow = previousOverflow
      menuTriggerRef.current?.focus()
    }
  }, [menuOpen])

  useEffect(() => { setMenuOpen(false) }, [location.pathname, location.search])

  const handleSignOut = async () => {
    setSigningOut(true)
    setSignOutError('')
    try {
      await signOut()
    } catch (error) {
      setSignOutError(error.message)
    } finally {
      setSigningOut(false)
    }
  }

  return <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <aside className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-white/[0.09] bg-[radial-gradient(ellipse_at_0%_0%,rgba(99,102,241,0.24),transparent_38%),linear-gradient(160deg,#101A3A_0%,#172554_52%,#25266B_100%)] transition-[width] duration-200 lg:flex ${admin && sidebarCollapsed ? 'w-[84px]' : 'w-[264px]'}`}>
      <Sidebar admin={admin} memberRoleLabel={memberRoleLabel} onSignOut={handleSignOut} signingOut={signingOut} collapsed={admin && sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed((value) => !value)} />
    </aside>

    {menuOpen && <div className="fixed inset-0 z-50 lg:hidden">
      <button type="button" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]" aria-label="Close workspace menu" />
      <aside ref={mobileDrawerRef} id="workspace-mobile-menu" role="dialog" aria-modal="true" aria-label={`${admin ? 'Administrator' : memberRoleLabel} workspace menu`} className="relative flex h-dvh w-[min(86vw,300px)] flex-col border-r border-white/[0.09] bg-[radial-gradient(ellipse_at_0%_0%,rgba(99,102,241,0.24),transparent_38%),linear-gradient(160deg,#101A3A_0%,#172554_52%,#25266B_100%)] shadow-2xl">
        <button ref={closeMenuRef} type="button" onClick={() => setMenuOpen(false)} className="absolute right-3 top-4 z-10 grid h-10 w-10 place-items-center rounded-xl text-white/75 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200" aria-label="Close workspace menu"><X size={19} /></button>
        <Sidebar admin={admin} memberRoleLabel={memberRoleLabel} close={() => setMenuOpen(false)} onSignOut={handleSignOut} signingOut={signingOut} />
      </aside>
    </div>}

    <div aria-hidden={menuOpen || undefined} className={admin && sidebarCollapsed ? 'lg:pl-[84px]' : 'lg:pl-[264px]'}>
      <div className="flex min-h-12 items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/80 lg:hidden">
        <button ref={menuTriggerRef} type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-blue-500/10" onClick={() => setMenuOpen(true)} aria-label={`Open ${admin ? 'administrator' : memberRoleLabel.toLowerCase()} workspace menu`} aria-expanded={menuOpen} aria-controls={menuOpen ? 'workspace-mobile-menu' : undefined}><Menu size={16} /> Menu</button>
        <Brand compact />
        <Brand compact />
      </div>
      {signOutError && <div className="mx-5 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200 sm:mx-8" role="alert">{signOutError}</div>}
      <main className="mx-auto max-w-[1440px] px-5 py-6 sm:px-8 sm:py-8 lg:px-10"><Outlet /></main>
    </div>
  </div>
}

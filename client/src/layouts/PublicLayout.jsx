import { useEffect, useState } from 'react'
import { ArrowUpRight, House, Menu, UserRound, UserPlus, X } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Brand } from '../components/Brand.jsx'
import { ThemeToggle } from '../components/ThemeToggle.jsx'
import { ActionLink } from '../components/Button.jsx'
import { useAuth } from '../components/AuthProvider.jsx'

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('home')
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isLanding = location.pathname === '/'
  const isContact = location.pathname === '/contact'
  const isHomeActive = isLanding && activeSection === 'home'
  const isAboutActive = isLanding && activeSection === 'about'
  const isContactActive = isContact || (isLanding && activeSection === 'contact')
  const isBrowsePage = location.pathname === '/items'
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register'
  const closeMenu = () => setMenuOpen(false)
  const returnToHomeTop = (event) => {
    closeMenu()
    if (location.pathname !== '/') return
    event.preventDefault()
    navigate('/', { replace: true })
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior }))
  }

  useEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0, behavior: 'auto' })
    setMenuOpen(false)
    if (location.hash) requestAnimationFrame(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }))
  }, [location.pathname, location.hash])

  useEffect(() => {
    if (!isLanding) {
      if (isContact) setActiveSection('contact')
      return undefined
    }

    const sections = ['home', 'about', 'contact'].map((id) => document.getElementById(id)).filter(Boolean)
    if (!sections.length || !('IntersectionObserver' in window)) return undefined

    // Keep the active band below the sticky header while the document scrolls.
    let activeLineOffset = 0
    const updateActiveSection = () => {
      const activeLine = activeLineOffset
      const current = sections.find((section) => {
        const rect = section.getBoundingClientRect()
        return rect.top <= activeLine && rect.bottom > activeLine
      })
      if (current) setActiveSection(current.id)
      else {
        const next = sections.find((section) => section.getBoundingClientRect().top > activeLine)
        setActiveSection((next ?? sections.at(-1)).id)
      }
    }

    let observer
    const observeAtViewportSize = () => {
      observer?.disconnect()
      const headerHeight = document.querySelector('header')?.getBoundingClientRect().height ?? 0
      const contentHeight = Math.max(0, window.innerHeight - headerHeight)
      activeLineOffset = headerHeight + Math.min(Math.round(contentHeight * 0.3), 140)
      const bottomInset = Math.max(0, window.innerHeight - activeLineOffset - 2)
      observer = new IntersectionObserver(updateActiveSection, {
        rootMargin: `-${activeLineOffset}px 0px -${bottomInset}px 0px`,
        threshold: 0,
      })
      sections.forEach((section) => observer.observe(section))
      updateActiveSection()
    }
    window.addEventListener('resize', observeAtViewportSize)
    observeAtViewportSize()
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', observeAtViewportSize)
    }
  }, [isLanding, isContact])

  return (
    <div className={`${isAuthPage ? 'min-h-[100svh]' : 'flex min-h-[100svh] flex-col'} bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100`}>
      {!isAuthPage && <header className={`${isLanding ? 'border-transparent bg-[#03091c] text-white' : 'border-slate-200/80 bg-white/95 text-slate-900 dark:border-slate-800 dark:bg-slate-950/95'} sticky top-0 z-30 shrink-0 border-b backdrop-blur-xl`}>
        <div className={`relative mx-auto flex ${isLanding ? 'h-20 max-w-[1960px] xl:h-24' : 'h-[76px] max-w-7xl'} w-full items-center justify-between px-5 sm:px-8 lg:px-10 2xl:px-16`}>
          {isLanding ? <Link to="/" className="group inline-flex min-w-0 items-center gap-3 rounded-lg text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 sm:gap-4" aria-label="Arsi University home"><span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-white shadow-[0_0_20px_rgba(59,130,246,.3)] ring-2 ring-blue-300/70 transition group-hover:scale-105 sm:h-14 sm:w-14 xl:h-16 xl:w-16"><img src="/assets/arsi-university-logo-new.png" alt="" aria-hidden="true" className="h-full w-full object-cover" /></span><span className="min-w-0 border-l border-white/55 pl-3 sm:pl-5"><span className="block truncate text-base font-bold tracking-tight sm:text-xl xl:text-[28px]">Arsi University</span><span className="aru-university-motto">Like our star athletes, excelling professionals!</span></span></Link> : isBrowsePage ? <Link to="/" className="group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" aria-label="FindIt at Arsi University home"><span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-slate-200 transition group-hover:scale-105 dark:ring-slate-700"><img src="/assets/arsi-university-logo-new.png" alt="" aria-hidden="true" className="h-full w-full object-cover" /></span><span className="leading-tight"><span className="block text-base font-bold tracking-tight text-slate-950 dark:text-white">Campus <span className="bg-gradient-to-r from-[#1d4ed8] to-[#4338ca] bg-clip-text font-extrabold text-transparent">L&amp;F</span></span><span className="mt-1 block text-[10px] font-medium tracking-wide text-slate-500 dark:text-slate-400">ARSI UNIVERSITY</span></span></Link> : <Brand />}
          <nav className={`hidden items-center gap-8 ${isLanding ? 'absolute left-1/2 -translate-x-1/2 rounded-full border border-blue-300/15 bg-[#0b1735]/75 px-5 py-2.5 shadow-[0_8px_32px_rgba(4,20,67,.42)] backdrop-blur-xl lg:flex xl:gap-10 xl:px-8 xl:py-3' : 'md:flex'}`} aria-label="Main navigation">
            {isBrowsePage ? null : isLanding ? <><Link onClick={returnToHomeTop} aria-current={isHomeActive ? 'page' : undefined} className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition sm:text-base ${isHomeActive ? 'bg-blue-500/15 text-blue-300' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'}`} to="/"><House size={17} fill="currentColor" aria-hidden="true" />Home</Link><Link aria-current={isAboutActive ? 'location' : undefined} className={`rounded-full px-3 py-2 text-sm font-semibold transition sm:text-base ${isAboutActive ? 'bg-blue-500/15 text-blue-300' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'}`} to="/#about">About</Link><Link aria-current={isContactActive ? 'location' : undefined} className={`rounded-full px-3 py-2 text-sm font-semibold transition sm:text-base ${isContactActive ? 'bg-blue-500/15 text-blue-300' : 'text-white/75 hover:bg-white/[0.06] hover:text-white'}`} to="/#contact">Contact</Link></> : isContact ? <><Link className="text-sm font-medium text-slate-600 transition hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-300" to="/#about">About</Link><Link aria-current="page" className="text-sm font-semibold text-blue-700 transition dark:text-blue-300" to="/contact">Contact</Link></> : <><Link className="text-sm font-medium text-slate-600 transition hover:text-navy-950 dark:text-slate-300 dark:hover:text-white" to="/items">Browse reports</Link><Link className="text-sm font-medium text-slate-600 transition hover:text-navy-950 dark:text-slate-300 dark:hover:text-white" to="/#about">About</Link><Link className="text-sm font-medium text-slate-600 transition hover:text-navy-950 dark:text-slate-300 dark:hover:text-white" to="/#how-it-works">How it works</Link><Link className="text-sm font-medium text-slate-600 transition hover:text-navy-950 dark:text-slate-300 dark:hover:text-white" to="/#community">For the community</Link><Link className="text-sm font-medium text-slate-600 transition hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-300" to="/contact">Contact</Link></>}
          </nav>
          <div className={`hidden items-center gap-3 ${isLanding ? 'lg:flex' : 'md:flex'}`}>
            {!isLanding && <ThemeToggle />}
            {user ? <><ActionLink to={user.role === 'admin' ? '/admin' : '/student'} variant="secondary" className={`min-h-9 px-4 ${isLanding ? '!border-white/20 !bg-white/10 !text-white hover:!bg-white/15' : ''}`}>Open workspace <ArrowUpRight size={15} aria-hidden="true" /></ActionLink>{isLanding && <ThemeToggle className="!h-9 !w-9 !border-blue-300/30 !bg-blue-500/15 !text-cyan-100 hover:!bg-blue-500/25" />}</> : isLanding ? <><ActionLink to="/login" className="min-h-10 rounded-xl bg-blue-600 px-5 text-sm font-semibold shadow-[0_8px_24px_rgba(0,94,255,.35)] hover:-translate-y-0.5 hover:bg-blue-500"><UserRound size={18} aria-hidden="true" />Login</ActionLink><ActionLink to="/register" variant="secondary" className="min-h-10 rounded-xl !border-blue-400/45 !bg-blue-950/65 px-5 text-sm font-semibold !text-blue-50 shadow-sm hover:-translate-y-0.5 hover:!border-cyan-300/70 hover:!bg-blue-900/80"><UserPlus size={17} aria-hidden="true" />Sign Up</ActionLink><ThemeToggle className="!h-9 !w-9 !border-blue-300/30 !bg-blue-500/15 !text-cyan-100 hover:!bg-blue-500/25" /></> : <>
              <ActionLink to="/login" variant="subtle" className={`min-h-11 rounded-xl px-5 ${isLanding ? '!border !border-white/20 !bg-white/[0.055] !text-white shadow-sm hover:!-translate-y-0.5 hover:!border-blue-300/50 hover:!bg-white/10 hover:!text-white' : 'border border-slate-200 dark:border-slate-700'}`}>Login</ActionLink>
              <ActionLink to="/register" className={`min-h-11 rounded-xl px-6 text-sm ${isLanding ? '!bg-gradient-to-r !from-blue-600 !via-blue-600 !to-indigo-600 !text-white shadow-[0_8px_24px_rgba(37,99,235,.28)] hover:!-translate-y-0.5 hover:!from-blue-500 hover:!via-blue-500 hover:!to-indigo-500' : 'bg-gradient-to-r from-blue-700 to-indigo-700 shadow-md hover:from-blue-600 hover:to-indigo-600'}`}>{isLanding ? 'Sign Up' : 'Create account'} {!isLanding && <UserPlus size={15} />}</ActionLink>
            </>}
          </div>
          <div className={`flex items-center gap-2 ${isLanding ? 'lg:hidden' : 'md:hidden'}`}>
            <ThemeToggle className={isLanding ? '!border-white/15 !bg-white/[0.06] !text-white' : ''} />
            <button type="button" onClick={() => setMenuOpen((open) => !open)} className={`grid h-10 w-10 place-items-center rounded-xl border ${isLanding ? 'border-white/15 text-white' : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'}`} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-navigation">
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
        {menuOpen && <nav id="mobile-navigation" className={`border-t px-5 py-4 ${isLanding ? 'border-white/10 bg-[#0b0c18]/95 text-white lg:hidden' : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 md:hidden'}`} aria-label="Mobile navigation">
          {isBrowsePage ? null : isLanding ? <><Link onClick={returnToHomeTop} aria-current={isHomeActive ? 'page' : undefined} className={`block rounded-lg px-3 py-3 text-base font-semibold transition ${isHomeActive ? 'bg-blue-500/15 text-blue-300' : 'text-white/85 hover:bg-white/10'}`} to="/">Home</Link><Link onClick={closeMenu} aria-current={isAboutActive ? 'location' : undefined} className={`block rounded-lg px-3 py-3 text-base font-semibold transition ${isAboutActive ? 'bg-blue-500/15 text-blue-300' : 'text-white/75 hover:bg-white/10'}`} to="/#about">About</Link><Link onClick={closeMenu} aria-current={isContactActive ? 'location' : undefined} className={`block rounded-lg px-3 py-3 text-base font-semibold transition ${isContactActive ? 'bg-blue-500/15 text-blue-300' : 'text-white/75 hover:bg-white/10'}`} to="/#contact">Contact</Link></> : isContact ? <><Link onClick={closeMenu} className="block rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900" to="/#about">About</Link><Link onClick={closeMenu} aria-current="page" className="block rounded-lg bg-blue-50 px-3 py-3 text-sm font-semibold text-blue-800 dark:bg-blue-500/10 dark:text-blue-300" to="/contact">Contact</Link></> : <><Link onClick={closeMenu} className="block rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900" to="/items">Browse reports</Link><Link onClick={closeMenu} className="block rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900" to="/#about">About</Link><Link onClick={closeMenu} className="block rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900" to="/#how-it-works">How it works</Link><Link onClick={closeMenu} className="block rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-900" to="/#community">For the community</Link><Link onClick={closeMenu} className="block rounded-lg px-3 py-3 text-sm font-medium text-slate-600 transition hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-300" to="/contact">Contact</Link></>}
          {user ? <Link onClick={closeMenu} className="mt-2 block rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-semibold text-white" to={user.role === 'admin' ? '/admin' : '/student'}>Open workspace</Link> : <div className="mt-2 grid grid-cols-2 gap-2"><Link onClick={closeMenu} className={`rounded-xl border px-4 py-3.5 text-center text-base font-semibold transition ${isLanding ? 'border-white/20 bg-white/[0.055] text-white hover:bg-white/10' : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900'}`} to="/login">Login</Link><Link onClick={closeMenu} className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3.5 text-center text-base font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:from-blue-500 hover:to-indigo-500" to="/register">Sign Up</Link></div>}
        </nav>}
      </header>}
      <div className={`${isAuthPage ? '' : 'min-w-0 flex-1'} ${isContact ? 'overflow-x-clip' : ''}`}>
        <Outlet />
      </div>
      {!isAuthPage && <footer className="shrink-0 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-5 py-2 sm:px-8 lg:px-10">
          <div className="flex h-8 items-center justify-between gap-3">
            <Brand compact />
            <a className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-300" href="https://arsiuniversity.edu.et/" target="_blank" rel="noreferrer">Arsi University <ArrowUpRight size={13} /></a>
          </div>
          <p className="mt-1 border-t border-slate-100 pt-1.5 text-center text-[10px] leading-4 text-slate-500 dark:border-slate-800 dark:text-slate-400">© {new Date().getFullYear()} FindIt@ARU · Arsi University</p>
        </div>
      </footer>}
    </div>
  )
}

import { ArrowRight, ArrowUpRight, BookOpen, ClipboardList, GraduationCap, HeartHandshake, Image, MapPin, Search, ShieldCheck, Sparkles, UsersRound, UserRoundCog } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ActionLink } from '../components/Button.jsx'

const workflow = [
  { number: '01', icon: ClipboardList, title: 'Report an Item', description: 'A clear description and campus location help someone recognize what you found.' },
  { number: '02', icon: Search, title: 'Search and Discover', description: 'Explore the shared space for belongings reported by the university community.' },
  { number: '03', icon: HeartHandshake, title: 'Claim and Recover', description: 'The university can support a careful handover when the right owner is identified.' },
]

const features = [
  { icon: ClipboardList, title: 'Centralized Reporting', description: 'Explore the shared space for belongings reported by the university community.' },
  { icon: Search, title: 'Smart Search', description: 'Category, detail and date suggestions help people discover relevant reports.' },
  { icon: Image, title: 'Photo-Based Reports', description: 'Add item photographs to help the community recognize a report.' },
  { icon: ShieldCheck, title: 'Ownership Claims', description: 'Administrator-reviewed recovery helps support a careful return.' },
  { icon: BookOpen, title: 'Personal Dashboard', description: 'Your latest lost and found reports are available in your campus workspace.' },
  { icon: UsersRound, title: 'Community Participation', description: 'Students, instructors, and staff each have a part in helping the community keep track of what matters.' },
]

const community = [
  { icon: GraduationCap, title: 'Students' },
  { icon: BookOpen, title: 'Instructors' },
  { icon: UsersRound, title: 'University Staff' },
  { icon: UserRoundCog, title: 'Administrators' },
]

function SectionIntro({ eyebrow, title, description, centered = false }) {
  return <div className={`${centered ? 'mx-auto text-center' : ''} max-w-2xl`}>
    <p className="text-xs font-bold uppercase tracking-[0.17em] text-blue-700 dark:text-blue-300">{eyebrow}</p>
    <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">{title}</h2>
    {description && <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-400">{description}</p>}
  </div>
}

export function AboutPage() {
  return <div id="about" className="scroll-mt-24 min-h-full overflow-x-clip bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">
    <section className="relative isolate overflow-hidden bg-[#080914] px-5 py-20 text-white sm:px-8 sm:py-28 lg:px-10">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_10%,rgba(37,99,235,.30),transparent_40%),radial-gradient(ellipse_at_85%_78%,rgba(109,40,217,.28),transparent_42%),linear-gradient(135deg,#0b1731_0%,#0a1022_52%,#17102a_100%)]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-35 [background-image:linear-gradient(115deg,transparent_30%,rgba(95,145,255,.13)_47%,transparent_61%)]" />
      <div className="mx-auto max-w-7xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-blue-200/15 bg-white/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.17em] text-blue-100"><Sparkles size={13} /> About the campus platform</p>
        <h1 className="mt-5 max-w-4xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">About FindIt@ARU</h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-200/80 sm:text-base">FindIt@ARU is being shaped around the practical steps that help misplaced belongings get home.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ActionLink to="/items" className="min-h-11 rounded-xl">Explore Items <ArrowRight size={16} /></ActionLink>
          <ActionLink to="/student/reports/new/lost" variant="secondary" className="min-h-11 rounded-xl border-white/20 bg-white/[0.07] text-white hover:bg-white/[0.12]">Report an Item <ArrowUpRight size={15} /></ActionLink>
        </div>
      </div>
    </section>

    <section className="px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <SectionIntro eyebrow="Purpose and direction" title="Our Purpose" />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[{ icon: HeartHandshake, title: 'Our Mission', description: 'A clear description and campus location help someone recognize what you found.' }, { icon: Sparkles, title: 'Our Vision', description: 'The university can support a careful handover when the right owner is identified.' }].map(({ icon: Icon, title, description }) => <article key={title} className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-950/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-900 sm:p-8"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><Icon size={21} /></span><h3 className="mt-5 text-xl font-semibold text-slate-950 dark:text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">{description}</p></article>)}
        </div>
      </div>
    </section>

    <section id="how-it-works" className="scroll-mt-24 border-y border-slate-200 bg-white px-5 py-16 dark:border-slate-800 dark:bg-slate-900/40 sm:px-8 sm:py-20 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <SectionIntro eyebrow="A simple shared process" title="How FindIt@ARU Works" description="A little information can go a long way." />
        <div className="relative mt-10 grid gap-4 md:grid-cols-3">
          <div aria-hidden="true" className="absolute left-[16%] right-[16%] top-10 hidden border-t border-dashed border-blue-300 dark:border-blue-900 md:block" />
          {workflow.map(({ number, icon: Icon, title, description }) => <article key={number} className="relative rounded-3xl border border-slate-200 bg-slate-50 p-6 transition duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:p-7"><div className="flex items-center justify-between"><span className="text-xs font-bold tracking-[0.16em] text-blue-700 dark:text-blue-300">{number}</span><span className="grid h-12 w-12 place-items-center rounded-2xl border border-blue-100 bg-white text-blue-800 shadow-sm dark:border-blue-900 dark:bg-slate-950 dark:text-blue-300"><Icon size={20} /></span></div><h3 className="mt-6 text-lg font-semibold text-slate-950 dark:text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">{description}</p></article>)}
        </div>
      </div>
    </section>

    <section className="px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <SectionIntro eyebrow="Designed for practical recovery" title="What Makes FindIt@ARU Useful?" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-900"><span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-800 dark:bg-indigo-400/10 dark:text-indigo-300"><Icon size={18} /></span><h3 className="mt-4 text-base font-semibold text-slate-950 dark:text-white">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{description}</p></article>)}
        </div>
      </div>
    </section>

    <section id="community" className="scroll-mt-24 bg-slate-100 px-5 py-16 dark:bg-slate-900/50 sm:px-8 sm:py-20 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <SectionIntro eyebrow="For every corner of campus" title="Built for the ARU Community" description="Students, instructors, and staff each have a part in helping the community keep track of what matters." />
        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {community.map(({ icon: Icon, title }) => <article key={title} className="flex min-h-28 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-950 sm:gap-4 sm:p-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><Icon size={18} /></span><h3 className="text-sm font-semibold text-slate-950 dark:text-white sm:text-base">{title}</h3></article>)}
        </div>
      </div>
    </section>

    <section className="px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
      <div className="mx-auto grid max-w-7xl gap-10 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm dark:border-blue-950 dark:bg-slate-900 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
        <div><SectionIntro eyebrow="A careful, community-led return" title="Our Commitment" description="The university can support a careful handover when the right owner is identified." /></div>
        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col"><ActionLink to="/items" className="min-h-11">Browse Lost &amp; Found Items <ArrowRight size={16} /></ActionLink><ActionLink to="/register" variant="secondary" className="min-h-11">Create Your Account <ArrowUpRight size={15} /></ActionLink></div>
      </div>
    </section>

    <section className="relative isolate overflow-hidden bg-[#101a3a] px-5 py-16 text-center text-white sm:px-8 sm:py-20 lg:px-10">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_120%,rgba(99,102,241,.42),transparent_55%)]" />
      <div className="mx-auto max-w-3xl"><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Be Part of a More Connected Campus</h2><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-blue-100/75">Students, instructors, and staff each have a part in helping the community keep track of what matters.</p><div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"><ActionLink to="/register" className="min-h-11">Create Your Account <ArrowRight size={16} /></ActionLink><ActionLink to="/items" variant="secondary" className="min-h-11 border-white/20 bg-white/[0.07] text-white hover:bg-white/[0.12]">Browse Lost &amp; Found Items <ArrowUpRight size={15} /></ActionLink></div><Link to="/student/reports/new/lost" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-blue-100 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200">Report an Item <ArrowRight size={15} /></Link></div>
    </section>
  </div>
}

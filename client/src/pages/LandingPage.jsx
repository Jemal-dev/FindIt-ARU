import { ArrowRight, LockKeyhole, Package, Search, ShieldCheck, Sparkles, Star } from 'lucide-react'
import { ActionLink } from '../components/Button.jsx'
import { ContactPage } from './ContactPage.jsx'
import { AboutPage } from './AboutPage.jsx'
import foundItemIllustration from '../assets/between_item_found.png'
import maleStudentImage from '../assets/student_1_male.png'

const highlights = [
  { icon: Search, title: 'Smart Matching', description: 'Category, detail and date suggestions' },
  { icon: ShieldCheck, title: 'Verified Claims', description: 'Administrator-reviewed recovery' },
  { icon: LockKeyhole, title: 'Private Claims', description: 'Contact details shared with report owners' },
]

export function LandingPage() {
  return <main>
    <section id="home" className="aru-hero relative isolate flex min-h-full flex-col overflow-hidden bg-[#02091d] text-white">
      <img src="/assets/aru-campus-background.jpg" alt="" aria-hidden="true" className="aru-hero-background" />
      <img src="/campus-light-trails.svg" alt="" aria-hidden="true" className="aru-light-trails pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover opacity-90 mix-blend-screen" />
      <div className="aru-hero-scene" aria-hidden="true">
        <img src={maleStudentImage} alt="" className="aru-hero-art aru-hero-male" />
        <img src="/assets/student_2_female.png" alt="" className="aru-hero-art aru-hero-female" />
        <img src={foundItemIllustration} alt="" className="aru-hero-art aru-hero-found" />
      </div>
      <div aria-hidden="true" className="aru-hero-tint" />

      <div className="relative z-10 mx-auto flex w-full max-w-[1960px] flex-1 flex-col px-5 pb-7 pt-8 sm:px-8 sm:pt-10 lg:px-12 xl:px-16">
        <div className="flex flex-1 items-center">
          <div className="w-full max-w-[800px] py-8 lg:min-h-[500px] lg:w-[49%] lg:py-12 xl:min-h-[540px]">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-cyan-300/40 bg-blue-600/30 px-4 py-2 text-xs font-bold text-white shadow-[0_0_24px_rgba(0,151,255,.55),inset_0_0_12px_rgba(32,154,255,.24)] backdrop-blur-md sm:text-sm"><Star size={17} fill="currentColor" className="text-cyan-100" />Smart campus system</div>
            <h1 className="mt-5 text-[clamp(3.1rem,5.7vw,6.7rem)] font-extrabold leading-[.91] tracking-[-.055em] text-white [text-shadow:0_5px_32px_rgba(75,142,255,.32)]">Lost Something<br />on <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-400 bg-clip-text text-transparent">Campus?</span></h1>
            <p className="mt-6 max-w-[690px] text-base leading-7 text-blue-50/90 sm:text-lg sm:leading-8">Smart matching connects lost reports with found items using their details. Campus admins review reports and claims to support a safe return.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:gap-4">
              <ActionLink to="/student/reports/new/lost" className="min-h-14 justify-between rounded-2xl bg-gradient-to-r from-blue-600 via-blue-600 to-sky-500 px-6 text-base font-bold shadow-[0_8px_32px_rgba(0,104,255,.4)] transition hover:-translate-y-0.5 hover:from-blue-500 hover:to-cyan-400 sm:min-w-[270px]"><span className="inline-flex items-center gap-3"><Search size={22} strokeWidth={2.6} />Report Lost Item</span><ArrowRight size={21} /></ActionLink>
              <ActionLink to="/student/reports/new/found" variant="secondary" className="!min-h-14 justify-between rounded-2xl !border-blue-500/90 !bg-[#06122d] px-6 text-base font-bold !text-white shadow-[0_0_24px_rgba(0,92,255,.15)] backdrop-blur-md transition hover:-translate-y-0.5 hover:border-cyan-300 hover:!bg-blue-950 sm:min-w-[270px]"><span className="inline-flex items-center gap-3"><Package size={22} fill="currentColor" />Report Found Item</span><ArrowRight size={21} /></ActionLink>
            </div>
          </div>
          <div className="hidden flex-1 lg:block" aria-hidden="true" />
        </div>

        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4 lg:gap-6">
          {highlights.map(({ icon: Icon, title, description }) => <article key={title} className="group flex min-h-[82px] items-center gap-4 rounded-[22px] border border-blue-300/20 bg-[linear-gradient(110deg,rgba(14,31,78,.88),rgba(8,20,53,.83))] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,.22)] backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-blue-300/45 hover:shadow-[0_18px_42px_rgba(0,90,255,.2)] sm:min-h-[104px] sm:gap-5 sm:p-5 xl:min-h-[128px] xl:px-8">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-cyan-200/40 bg-blue-600 text-white shadow-[0_0_26px_rgba(0,105,255,.75)] sm:h-14 sm:w-14 xl:h-[76px] xl:w-[76px]"><Icon size={25} strokeWidth={2.2} className="sm:h-8 sm:w-8" /></span>
            <span className="min-w-0"><span className="block text-sm font-bold text-white sm:text-base xl:text-xl">{title}</span><span className="mt-1 block text-xs leading-5 text-blue-100/85 sm:text-sm xl:text-base">{description}</span></span>
            <Sparkles size={17} className="ml-auto hidden shrink-0 text-blue-100/80 sm:block" aria-hidden="true" />
          </article>)}
        </div>
      </div>
    </section>

    <AboutPage />
    <ContactPage embedded />
  </main>
}

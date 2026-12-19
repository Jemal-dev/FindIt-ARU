import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from '../components/ThemeToggle.jsx'
import { Button } from '../components/Button.jsx'

export function NotFoundPage() {
  return <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-12 dark:bg-slate-950"><div className="absolute right-5 top-5"><ThemeToggle /></div><div className="max-w-md text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300"><Compass size={25} /></span><p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-blue-700 dark:text-blue-300">404 Â· Page not found</p><h1 className="mt-3 text-3xl font-bold tracking-tight text-navy-950 dark:text-white">This path hasnâ€™t been mapped yet.</h1><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">The page may have moved, or its feature may be planned for a later phase.</p><Button as={Link} to="/" className="mt-7"><ArrowLeft size={16} /> Back to FindIt@ARU</Button></div></main>
}

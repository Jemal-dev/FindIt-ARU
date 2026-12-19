import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Brand({ compact = false, inverse = false }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" aria-label="FindIt at Arsi University home">
      <span className={`grid ${compact ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl'} place-items-center shadow-sm transition-transform group-hover:-rotate-6 ${inverse ? 'bg-white text-navy-950' : 'bg-navy-950 text-white dark:bg-blue-500'}`}>
        <Compass size={compact ? 16 : 21} strokeWidth={2.2} aria-hidden="true" />
      </span>
      {!compact && <span className="leading-tight">
        <span className={`block text-[15px] font-bold tracking-tight ${inverse ? 'text-white' : 'text-slate-950 dark:text-white'}`}>FindIt<span className={inverse ? 'text-blue-200' : 'text-blue-700 dark:text-blue-300'}>@ARU</span></span>
        <span className={`mt-1 block text-[11px] font-medium tracking-wide ${inverse ? 'text-blue-100/70' : 'text-slate-500 dark:text-slate-400'}`}>ARSI UNIVERSITY</span>
      </span>}
    </Link>
  )
}

import { Link } from 'react-router-dom'

const variants = {
  primary: 'bg-blue-700 text-white shadow-sm hover:bg-blue-800 focus-visible:ring-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400',
  secondary: 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
  subtle: 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
}

const base = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50 dark:focus-visible:ring-offset-slate-950'

export function Button({ as: Element = 'button', variant = 'primary', className = '', children, ...props }) {
  return <Element className={`${base} ${variants[variant] ?? variants.primary} ${className}`} {...props}>{children}</Element>
}

export function ActionLink({ to, variant = 'primary', className = '', children, ...props }) {
  return <Button as={Link} to={to} variant={variant} className={className} {...props}>{children}</Button>
}

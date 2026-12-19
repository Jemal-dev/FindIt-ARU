import { Moon, Sun } from 'lucide-react'
import { useTheme } from './ThemeProvider.jsx'

export function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme()
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
  const Icon = theme === 'dark' ? Moon : Sun

  return (
    <button type="button" onClick={toggleTheme} aria-pressed={theme === 'dark'} className={`grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 ${className}`} aria-label={label} title={label}>
      <Icon size={18} aria-hidden="true" />
    </button>
  )
}

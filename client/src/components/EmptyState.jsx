export function EmptyState({ icon: Icon, eyebrow, title, description, children }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
      {Icon && <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white text-blue-800 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-blue-300 dark:ring-slate-700"><Icon size={22} aria-hidden="true" /></span>}
      {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-300">{eyebrow}</p>}
      <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-600 dark:text-slate-400">{description}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}

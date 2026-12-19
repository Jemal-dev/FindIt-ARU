import { useState } from 'react'
import { ArrowRight, ArrowUpRight, AtSign, CheckCircle2, Clock3, LoaderCircle, MapPin, MessageSquareText, Phone, Send, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'

const initialValues = { name: '', phone: '', email: '', subject: '', message: '' }
const fieldClass = 'mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#0b1428]/90 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-400 hover:border-cyan-300/40 focus:border-cyan-300 focus:bg-[#0b1428] focus:ring-4 focus:ring-cyan-300/10'

function ContactField({ label, name, values, errors, onChange, required = false, type = 'text', placeholder, autoComplete }) {
  const errorId = `${name}-error`
  return <div className="min-w-0">
    <label htmlFor={`contact-${name}`} className="text-xs font-semibold text-slate-100">{label}{required && <span className="ml-1 text-rose-300" aria-hidden="true">*</span>}</label>
    <input id={`contact-${name}`} name={name} type={type} value={values[name]} onChange={onChange} required={required} maxLength={name === 'name' ? 120 : name === 'email' ? 254 : name === 'phone' ? 32 : 160} autoComplete={autoComplete} placeholder={placeholder} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? errorId : undefined} className={`${fieldClass} ${errors[name] ? '!border-rose-400 focus:!border-rose-500 focus:!ring-rose-500/10' : ''}`} />
    {errors[name] && <p id={errorId} className="mt-1.5 text-xs font-medium text-rose-300">{errors[name]}</p>}
  </div>
}

export function ContactPage({ embedded = false }) {
  const Page = embedded ? 'section' : 'main'
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setRequestError('')
    setSuccess('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setErrors({})
    setRequestError('')
    setSuccess('')
    setSubmitting(true)
    try {
      const result = await apiRequest('/api/contact', { method: 'POST', body: values })
      setSuccess(result.message)
      setValues(initialValues)
    } catch (error) {
      setErrors(error.fields ?? {})
      setRequestError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return <Page id={embedded ? 'contact' : undefined} className={`relative box-border min-h-full w-full min-w-0 overflow-x-clip px-5 py-8 sm:px-8 sm:py-10 lg:px-10 ${embedded ? 'scroll-mt-24 bg-slate-50 dark:bg-slate-950' : 'bg-[linear-gradient(112deg,#10284a_0%,#1b6578_48%,#472c49_100%)]'}`}>
    {!embedded && <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_48%_48%,rgba(48,197,205,.16),transparent_48%)]" />}
    <div className="relative mx-auto max-w-7xl">
      <section className="mb-7 flex flex-col justify-between gap-5 sm:mb-9 sm:flex-row sm:items-end">
        <div><p className={`inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] ${embedded ? 'text-blue-700 dark:text-blue-300' : 'text-cyan-300'}`}><span className={`h-1.5 w-1.5 rounded-full ${embedded ? 'bg-blue-600' : 'bg-cyan-300'}`} />FindIt@ARU support</p><h1 className={`mt-3 text-3xl font-bold tracking-tight sm:text-4xl ${embedded ? 'text-slate-950 dark:text-white' : 'text-white'}`}>Let’s get in touch.</h1><p className={`mt-3 max-w-xl text-sm leading-6 ${embedded ? 'text-slate-600 dark:text-slate-400' : 'text-white/75'}`}>Questions about FindIt@ARU or need help with a campus report? Send a message or reach us through the contact details below.</p></div>
        <Link to="/" className="inline-flex min-h-10 w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-900 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"><ArrowRight size={14} className="rotate-180" />Back to home</Link>
      </section>

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,.92fr)_minmax(0,1.08fr)] lg:gap-6">
        <section aria-labelledby="get-in-touch-title" className="overflow-hidden rounded-[26px] bg-[linear-gradient(145deg,#101A3A_0%,#172554_56%,#312E81_100%)] p-5 text-white shadow-[0_24px_60px_-36px_rgba(23,37,84,.6)] sm:p-7 lg:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-200">Contact information</p>
          <h2 id="get-in-touch-title" className="mt-2 text-2xl font-bold uppercase tracking-tight sm:text-3xl">GET IN TOUCH</h2>
          <p className="mt-2 max-w-md text-xs leading-5 text-blue-100/70">We’re here to help the Arsi University community reconnect with their belongings.</p>

          <div className="mt-7 space-y-3">
            <a href="tel:+251926147550" className="group flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.055] p-3.5 transition duration-200 hover:border-blue-200/30 hover:bg-white/[0.1] sm:p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-400/15 text-blue-200 ring-1 ring-inset ring-blue-100/10"><Phone size={17} aria-hidden="true" /></span>
              <span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-100/55">Call us</span><span className="mt-1 block break-all text-sm font-semibold tracking-wide text-white sm:text-base">+251-926-14-75-50</span></span>
              <ArrowUpRight size={15} className="ml-auto shrink-0 text-blue-100/45 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-200" aria-hidden="true" />
            </a>
            <a href="mailto:jemal2415@gmail.com" className="group flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.055] p-3.5 transition duration-200 hover:border-blue-200/30 hover:bg-white/[0.1] sm:p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-300/15 text-indigo-200 ring-1 ring-inset ring-indigo-100/10"><AtSign size={17} aria-hidden="true" /></span>
              <span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-100/55">Email us</span><span className="mt-1 block break-all text-sm font-semibold text-white sm:text-base">jemal2415@gmail.com</span></span>
              <ArrowUpRight size={15} className="ml-auto shrink-0 text-blue-100/45 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-200" aria-hidden="true" />
            </a>
            <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.055] p-3.5 sm:p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-300/15 text-violet-200 ring-1 ring-inset ring-violet-100/10"><MapPin size={17} aria-hidden="true" /></span>
              <span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-100/55">Location</span><span className="mt-1 block text-sm font-semibold text-white sm:text-base">Asela, Ethiopia</span></span>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] p-1.5 shadow-lg">
            <iframe title="Map centered on Arsi University in Asella, Ethiopia" src="https://maps.google.com/maps?q=Arsi%20University%2C%20Asella%2C%20Ethiopia&z=15&output=embed" className="block h-56 w-full rounded-xl border-0 sm:h-64" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            <a href="https://www.google.com/maps/search/?api=1&query=Arsi+University%2C+Asella%2C+Ethiopia" target="_blank" rel="noreferrer" className="flex min-h-10 items-center justify-between gap-3 px-2 text-[11px] font-semibold text-blue-100/80 transition hover:text-white"><span className="inline-flex items-center gap-2"><MapPin size={14} />Arsi University · Asela, Ethiopia</span><span className="inline-flex items-center gap-1">Open map<ArrowUpRight size={13} /></span></a>
          </div>
          <p className="mt-4 flex items-center gap-2 text-[10px] leading-4 text-blue-100/55"><Clock3 size={13} />FindIt@ARU campus support · Arsi University</p>
        </section>

        <section aria-labelledby="contact-form-title" className="relative isolate overflow-hidden rounded-[26px] border border-blue-200/15 bg-[linear-gradient(145deg,#101a3a_0%,#142648_48%,#272044_100%)] p-5 text-white shadow-[0_26px_70px_-38px_rgba(8,15,39,.85)] sm:p-7 lg:p-9">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_100%_0%,rgba(124,58,237,.24),transparent_42%),radial-gradient(ellipse_at_0%_100%,rgba(34,211,238,.12),transparent_38%)]" />
          <div className="mb-6 flex items-start gap-3 border-b border-white/10 pb-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-200/15 bg-cyan-300/10 text-cyan-200 shadow-[0_0_24px_rgba(34,211,238,.1)]"><MessageSquareText size={18} aria-hidden="true" /></span><div><h2 id="contact-form-title" className="text-xl font-bold tracking-tight text-white sm:text-2xl">Contact us</h2><p className="mt-1 text-xs leading-5 text-blue-100/70">Send a message to the FindIt@ARU support team.</p></div></div>

          {requestError && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{requestError}</div>}
          {success && <div role="status" aria-live="polite" className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-5 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><CheckCircle2 size={16} className="mt-0.5 shrink-0" />{success}</div>}

          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <ContactField label="Name" name="name" values={values} errors={errors} onChange={update} required autoComplete="name" placeholder="Your name" />
              <ContactField label="Phone number" name="phone" values={values} errors={errors} onChange={update} type="tel" autoComplete="tel" placeholder="Optional phone number" />
              <ContactField label="Email" name="email" values={values} errors={errors} onChange={update} required type="email" autoComplete="email" placeholder="you@example.com" />
              <ContactField label="Subject" name="subject" values={values} errors={errors} onChange={update} required placeholder="How can we help?" />
            </div>
            <div>
              <label htmlFor="contact-message" className="text-xs font-semibold text-slate-100">Message<span className="ml-1 text-rose-300" aria-hidden="true">*</span></label>
              <textarea id="contact-message" name="message" value={values.message} onChange={update} required minLength={10} maxLength={5000} rows={6} placeholder="Tell us how we can help…" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : 'contact-message-hint'} className={`${fieldClass} min-h-36 resize-y ${errors.message ? '!border-rose-400 focus:!border-rose-500 focus:!ring-rose-500/10' : ''}`} />
              {errors.message ? <p id="contact-message-error" className="mt-1.5 text-xs font-medium text-rose-300">{errors.message}</p> : <p id="contact-message-hint" className="mt-1.5 text-[10px] text-blue-100/50">10–5,000 characters</p>}
            </div>
            <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-[10px] leading-4 text-blue-100/70"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-cyan-300" />Your message is stored securely for the support team.</p>
              <button type="submit" disabled={submitting} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-5 text-sm font-semibold text-white shadow-[0_10px_26px_rgba(59,80,215,.28)] transition duration-200 hover:-translate-y-0.5 hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500 hover:shadow-[0_14px_32px_rgba(91,73,233,.38)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#101a3a] disabled:translate-y-0 disabled:cursor-wait disabled:opacity-70 sm:w-auto">{submitting ? <><LoaderCircle size={16} className="animate-spin" />Sending…</> : <><Send size={15} />Send message</>}</button>
            </div>
          </form>
        </section>
      </div>
    </div>
  </Page>
}

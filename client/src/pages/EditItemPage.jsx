import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { PageHeading } from '../components/PageHeading.jsx'
import { ReportForm } from '../components/items/ReportForm.jsx'

export function EditItemPage() {
  const { itemId } = useParams()
  const navigate = useNavigate()
  const [item, setItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setItem(null)
    apiRequest(`/api/items/mine/${itemId}`, { signal: controller.signal }).then(({ item: report }) => setItem(report)).catch((requestError) => {
      if (requestError.name !== 'AbortError') setError(requestError.message)
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [itemId])

  const save = async (form) => {
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const { item: updated } = await apiRequest(`/api/items/${itemId}`, { method: 'PATCH', body: form })
      navigate(`/student/items/${updated.id}`, { replace: true, state: { notice: 'Your changes have been saved.' } })
    } catch (requestError) {
      setError(requestError.message)
      setFieldErrors(requestError.fields ?? {})
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="grid min-h-64 place-items-center text-sm text-slate-500 dark:text-slate-400" role="status">Loading your reportâ€¦</div>
  if (error && !item) return <div className="mx-auto max-w-2xl py-12 text-center"><p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p><Link to="/student/reports" className="mt-4 inline-flex text-xs font-semibold text-blue-800 dark:text-blue-300">Back to my reports</Link></div>
  if (!item) return null

  return <>
    <PageHeading eyebrow="Manage your report" title="Edit report" description="Update the details and status of this item report." action={<Link to={`/student/items/${item.id}`} className="text-xs font-semibold text-slate-500 hover:text-blue-800 dark:text-slate-400 dark:hover:text-blue-300">View report</Link>} />
    <ReportForm reportType={item.reportType} initialItem={item} onSave={save} saving={saving} saveError={error} serverErrors={fieldErrors} />
  </>
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiRequest } from '../lib/api.js'
import { ReportForm } from '../components/items/ReportForm.jsx'

export function ReportItemPage({ reportType }) {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const save = async (form) => {
    setSaving(true)
    setError('')
    setFieldErrors({})
    try {
      const { item } = await apiRequest('/api/items', { method: 'POST', body: form })
      navigate(`/student/items/${item.id}`, { replace: true, state: { notice: 'Your report has been submitted and is waiting for administrator review.' } })
    } catch (requestError) {
      setError(requestError.message)
      setFieldErrors(requestError.fields ?? {})
    } finally {
      setSaving(false)
    }
  }

  return <ReportForm reportType={reportType} onSave={save} saving={saving} saveError={error} serverErrors={fieldErrors} />
}

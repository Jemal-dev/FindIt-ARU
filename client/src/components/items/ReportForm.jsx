import { useEffect, useRef, useState } from 'react'
import { uploadPresigned } from '@vercel/blob/client'
import { ArrowLeft, ImagePlus, MapPin, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../../lib/api.js'
import { createInFlightGuard } from '../../lib/createInFlightGuard.js'
import { useAuth } from '../AuthProvider.jsx'
import { Button } from '../Button.jsx'

const MAX_IMAGES = 4
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const fieldClass = 'mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500'

function localDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function FieldError({ children }) {
  return children ? <p className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">{children}</p> : null
}

export function ReportForm({ reportType, initialItem, onSave, saving, saveError, serverErrors = {} }) {
  const editing = Boolean(initialItem)
  const { user } = useAuth()
  const [selectedReportType, setSelectedReportType] = useState(initialItem?.reportType ?? reportType)
  const [values, setValues] = useState({
    title: initialItem?.title ?? '',
    description: initialItem?.description ?? '',
    keywords: initialItem?.keywords ?? '',
    categoryId: initialItem?.category.id ?? '',
    locationName: initialItem?.location.name ?? '',
    eventDate: initialItem?.eventDate ?? localDate(),
    status: initialItem?.status ?? 'open',
    latitude: initialItem?.coordinates?.latitude ?? '',
    longitude: initialItem?.coordinates?.longitude ?? '',
  })
  const [categories, setCategories] = useState([])
  const [locations, setLocations] = useState([])
  const [catalogError, setCatalogError] = useState('')
  const [files, setFiles] = useState([])
  const [errors, setErrors] = useState({})
  const [fieldErrors, setFieldErrors] = useState(serverErrors)
  const [fileError, setFileError] = useState('')
  const [previews, setPreviews] = useState([])
  const [uploading, setUploading] = useState(false)
  const runSubmissionOnce = useRef(createInFlightGuard())
  const uploadedKeysByFile = useRef(new Map())

  useEffect(() => {
    const nextPreviews = files.map((file) => ({ file, url: URL.createObjectURL(file) }))
    setPreviews(nextPreviews)
    return () => nextPreviews.forEach(({ url }) => URL.revokeObjectURL(url))
  }, [files])
  useEffect(() => setFieldErrors(serverErrors), [serverErrors])
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      apiRequest('/api/items/categories', { signal: controller.signal }),
      apiRequest('/api/items/locations', { signal: controller.signal }),
    ]).then(([categoryResult, locationResult]) => {
      setCategories(categoryResult.categories)
      setLocations(locationResult.locations)
    }).catch((error) => {
      if (error.name !== 'AbortError') setCatalogError(error.message)
    })
    return () => controller.abort()
  }, [])

  const update = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErrors((current) => ({ ...current, [event.target.name]: undefined }))
    setFieldErrors((current) => ({ ...current, [event.target.name]: undefined }))
  }

  const selectFiles = (event) => {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    setFileError('')
    setFieldErrors((current) => ({ ...current, images: undefined }))
    if (selected.length + (initialItem?.images.length ?? 0) > MAX_IMAGES) {
      setFileError(`An item can have no more than ${MAX_IMAGES} images.`)
      return
    }
    const invalid = selected.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_IMAGE_BYTES)
    if (invalid) {
      setFileError(invalid.size > MAX_IMAGE_BYTES ? 'Each image must be 5 MB or smaller.' : 'Choose JPEG, PNG, or WebP images only.')
      return
    }
    setFiles(selected)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (saving) return
    await runSubmissionOnce.current(async () => {
      setErrors({})
      setFileError('')
      const nextErrors = {}
      if (values.title.trim().length < 3) nextErrors.title = 'Enter a title with at least 3 characters.'
      if (values.description.trim().length < 10) nextErrors.description = 'Add at least 10 characters of useful detail.'
      if (values.keywords.length > 500) nextErrors.keywords = 'Use no more than 500 characters.'
      if (!values.categoryId) nextErrors.categoryId = 'Choose a category.'
      if (values.locationName.trim().length < 2) nextErrors.locationName = 'Enter the campus location.'
      if (!values.eventDate || values.eventDate > localDate()) nextErrors.eventDate = 'Choose a valid date that is not in the future.'
      const hasLatitude = String(values.latitude).trim() !== ''
      const hasLongitude = String(values.longitude).trim() !== ''
      if (hasLatitude !== hasLongitude) nextErrors.latitude = 'Enter both coordinates or leave both blank.'
      if (hasLatitude && (!Number.isFinite(Number(values.latitude)) || Number(values.latitude) < -90 || Number(values.latitude) > 90)) nextErrors.latitude = 'Latitude must be between -90 and 90.'
      if (hasLongitude && (!Number.isFinite(Number(values.longitude)) || Number(values.longitude) < -180 || Number(values.longitude) > 180)) nextErrors.longitude = 'Longitude must be between -180 and 180.'
      if (Object.keys(nextErrors).length) {
        setErrors(nextErrors)
        return
      }

      const form = new FormData()
      if (!editing) form.append('reportType', selectedReportType)
      form.append('title', values.title.trim())
      form.append('description', values.description.trim())
      form.append('keywords', values.keywords.trim())
      form.append('categoryId', values.categoryId)
      form.append('locationName', values.locationName.trim())
      form.append('eventDate', values.eventDate)
      form.append('latitude', values.latitude)
      form.append('longitude', values.longitude)
      if (editing) form.append('status', values.status)
      files.forEach((file) => form.append('images', file, file.name))
      if (!import.meta.env.PROD) {
        await onSave(form)
        return
      }

      setUploading(true)
      try {
        const imageUploads = []
        for (const file of files) {
          let key = uploadedKeysByFile.current.get(file)
          if (!key) {
            const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type]
            if (!extension || !user?.id || !globalThis.crypto?.randomUUID) {
              throw new Error('The image upload could not be prepared. Refresh the page and try again.')
            }
            const pathname = `pending/${user.id}/${globalThis.crypto.randomUUID()}.${extension}`
            const upload = await uploadPresigned(pathname, file, {
              access: 'private',
              contentType: file.type,
              handleUploadUrl: '/api/items/uploads/presigned',
              clientPayload: JSON.stringify({ itemId: editing ? String(initialItem.id) : null, imageCount: files.length }),
            })
            key = upload.pathname
            uploadedKeysByFile.current.set(file, key)
          }
          imageUploads.push(key)
        }

        const json = Object.fromEntries([...form.entries()].filter(([key]) => key !== 'images'))
        json.imageUploads = imageUploads
        await onSave(json)
      } catch (error) {
        setFileError(error.message || 'An image could not be uploaded. Please try again.')
      } finally {
        setUploading(false)
      }
    })
  }

  return <form onSubmit={submit} className="mx-auto max-w-2xl">
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      <header className="bg-gradient-to-r from-blue-600 via-blue-600 to-fuchsia-500 px-5 py-4 text-white sm:px-6">
        <h2 className="text-lg font-bold tracking-tight">Report Lost / Found Item</h2>
        <p className="mt-1 text-xs text-white/80">Fill in the details below to submit your report.</p>
      </header>
      <div className="space-y-4 p-5 sm:p-6">
        {(saveError || catalogError) && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{saveError || catalogError}</div>}
        <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
          <div><label htmlFor="title" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Item Name</label><input id="title" name="title" value={values.title} onChange={update} required minLength={3} maxLength={140} className={fieldClass} placeholder="e.g. Black Wallet" aria-invalid={Boolean(errors.title || fieldErrors.title)} aria-describedby={errors.title || fieldErrors.title ? 'item-title-error' : undefined} />{(errors.title || fieldErrors.title) && <FieldError><span id="item-title-error">{errors.title || fieldErrors.title}</span></FieldError>}</div>
          <div><label htmlFor="reportType" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Report Type</label><select id="reportType" value={selectedReportType} onChange={(event) => setSelectedReportType(event.target.value)} disabled={editing} className={fieldClass}><option value="lost">Lost</option><option value="found">Found</option></select></div>
          <div><label htmlFor="categoryId" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Category</label><select id="categoryId" name="categoryId" value={values.categoryId} onChange={update} required className={fieldClass} aria-invalid={Boolean(errors.categoryId || fieldErrors.categoryId)}><option value="">Select Category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>{(errors.categoryId || fieldErrors.categoryId) && <FieldError>{errors.categoryId || fieldErrors.categoryId}</FieldError>}</div>
          <div><label htmlFor="locationName" className="text-xs font-semibold text-slate-700 dark:text-slate-200">{selectedReportType === 'lost' ? 'Last Seen Location' : 'Found At Location'}</label><div className="relative"><MapPin size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="locationName" name="locationName" list="campus-locations" value={values.locationName} onChange={update} required maxLength={160} className={`${fieldClass} pl-10`} placeholder="e.g. Library, Hostel" aria-invalid={Boolean(errors.locationName || fieldErrors.locationName)} /></div><datalist id="campus-locations">{locations.map((location) => <option key={location.id} value={location.name} />)}</datalist>{(errors.locationName || fieldErrors.locationName) && <FieldError>{errors.locationName || fieldErrors.locationName}</FieldError>}</div>
          <div><label htmlFor="eventDate" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Date {selectedReportType === 'lost' ? 'Lost' : 'Found'}</label><input id="eventDate" name="eventDate" type="date" max={localDate()} value={values.eventDate} onChange={update} required className={fieldClass} aria-invalid={Boolean(errors.eventDate || fieldErrors.eventDate)} />{(errors.eventDate || fieldErrors.eventDate) && <FieldError>{errors.eventDate || fieldErrors.eventDate}</FieldError>}</div>
          <div><label htmlFor="keywords" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Keywords</label><input id="keywords" name="keywords" value={values.keywords} onChange={update} maxLength={500} className={fieldClass} placeholder="e.g. black, leather, id" aria-invalid={Boolean(errors.keywords || fieldErrors.keywords)} />{(errors.keywords || fieldErrors.keywords) && <FieldError>{errors.keywords || fieldErrors.keywords}</FieldError>}</div>
          <div className="sm:col-span-2"><label htmlFor="description" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Description</label><textarea id="description" name="description" value={values.description} onChange={update} required minLength={10} maxLength={4000} rows={3} className={`${fieldClass} min-h-24 resize-y`} placeholder="Color, brand, and distinguishing features…" aria-invalid={Boolean(errors.description || fieldErrors.description)} />{(errors.description || fieldErrors.description) && <FieldError>{errors.description || fieldErrors.description}</FieldError>}</div>
          <div className="sm:col-span-2"><p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Coordinates <span className="font-normal text-slate-400">(optional)</span></p><div className="mt-1.5 grid gap-3 sm:grid-cols-2"><div><label htmlFor="latitude" className="sr-only">Latitude</label><input id="latitude" name="latitude" type="number" min="-90" max="90" step="any" value={values.latitude} onChange={update} className={fieldClass} placeholder="Latitude" aria-invalid={Boolean(errors.latitude || fieldErrors.latitude)} /></div><div><label htmlFor="longitude" className="sr-only">Longitude</label><input id="longitude" name="longitude" type="number" min="-180" max="180" step="any" value={values.longitude} onChange={update} className={fieldClass} placeholder="Longitude" aria-invalid={Boolean(errors.longitude || fieldErrors.longitude)} /></div></div>{(errors.latitude || errors.longitude || fieldErrors.latitude || fieldErrors.longitude) && <FieldError>{errors.latitude || errors.longitude || fieldErrors.latitude || fieldErrors.longitude}</FieldError>}</div>
          {editing && <div><label htmlFor="status" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Report status</label><select id="status" name="status" value={values.status} onChange={update} className={fieldClass} aria-invalid={Boolean(fieldErrors.status)}><option value="open">Open</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select>{fieldErrors.status && <FieldError>{fieldErrors.status}</FieldError>}</div>}
          {initialItem?.images.length > 0 && <div className="sm:col-span-2"><p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">Current photos</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{initialItem.images.map((image) => <img key={image.id} src={image.url} alt="Current item" className="aspect-square w-full rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700" />)}</div><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Remove existing photos from the report details page.</p></div>}
          {previews.length > 0 && <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">{previews.map(({ file, url }, index) => <div key={`${file.name}-${file.lastModified}`} className="relative"><img src={url} alt={`Selected upload ${index + 1}`} className="aspect-square w-full rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700" /><button type="button" disabled={uploading} onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-slate-950/75 text-white disabled:opacity-50" aria-label={`Remove ${file.name} from upload`}><X size={15} /></button></div>)}</div>}
          <div className="sm:col-span-2"><label htmlFor="item-images" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">Upload Image <span className="font-normal text-slate-400">(optional)</span></label><label className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 px-3.5 py-3 transition hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-blue-700 dark:hover:bg-blue-950/20"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-blue-800 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-blue-300 dark:ring-slate-700"><ImagePlus size={17} /></span><span className="min-w-0"><span className="block truncate text-xs font-medium text-slate-700 dark:text-slate-200">{files.length ? files.map((file) => file.name).join(', ') : 'Choose File — No file chosen'}</span><span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">JPG, PNG or WEBP · Max 5 MB each · Up to {MAX_IMAGES} images</span></span><input id="item-images" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectFiles} disabled={uploading || files.length + (initialItem?.images.length ?? 0) >= MAX_IMAGES} className="sr-only" /></label>{(fileError || fieldErrors.images) && <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">{fileError || fieldErrors.images}</p>}<p className="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400">Images only. Do not upload documents or executable files.</p></div>
        </div>
      </div>
      <footer className="border-t border-slate-100 p-5 dark:border-slate-800 sm:px-6"><Button type="submit" disabled={saving || uploading || Boolean(catalogError) || categories.length === 0} className="w-full">{uploading ? 'Uploading images' : saving ? 'Saving…' : editing ? 'Save changes' : 'Submit Report'}</Button><Link to={editing ? `/student/items/${initialItem.id}` : '/student'} className="mt-1 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"><ArrowLeft size={13} /> Cancel</Link></footer>
    </section>
  </form>
}

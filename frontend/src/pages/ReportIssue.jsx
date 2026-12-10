import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Camera, FileText, Sparkles, AlertCircle, X, UploadCloud, LoaderCircle } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Badge from '../components/common/Badge'
import FormField from '../components/common/FormField'
import Input from '../components/common/Input'
import Select from '../components/common/Select'
import Textarea from '../components/common/Textarea'
import IssueAiAssistance from '../components/issue/IssueAiAssistance'
import LocationPicker from '../components/map/LocationPicker'
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES } from '../utils/issueMeta'
import { createIssue } from '../services/issueService'
import { uploadIssueImages } from '../services/mediaService'
import { useToast } from '../hooks/useToast'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE_BYTES = 5 * 1024 * 1024
const MAX_FILES = 4

function ReportIssue() {
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    title: '',
    category: ISSUE_CATEGORIES[0],
    priority: 'medium',
    address: '',
    description: '',
  })
  const [coords, setCoords] = useState(null) // { lat, lng } or null
  const [selectedPhotos, setSelectedPhotos] = useState([])
  const [photoError, setPhotoError] = useState('')
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [uploadStage, setUploadStage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const applyAiSuggestion = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  const handleFileChange = (e) => {
    setPhotoError('')
    const incoming = Array.from(e.target.files || [])
    e.target.value = ''

    const combinedCount = selectedPhotos.length + incoming.length
    if (combinedCount > MAX_FILES) {
      setPhotoError(`You can attach up to ${MAX_FILES} images per issue.`)
      return
    }

    const validNext = []
    for (const file of incoming) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setPhotoError(`"${file.name}" is not a supported image type (JPEG, PNG, WEBP, GIF).`)
        return
      }
      if (file.size > MAX_SIZE_BYTES) {
        setPhotoError(`"${file.name}" exceeds the 5 MB file size limit.`)
        return
      }
      validNext.push({
        file,
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        previewUrl: URL.createObjectURL(file),
      })
    }

    setSelectedPhotos((prev) => [...prev, ...validNext])
  }

  const removeSelectedPhoto = (index) => {
    setPhotoError('')
    setSelectedPhotos((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((_, i) => i !== index)
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')

    const nextErrors = {}
    if (!form.title.trim() || form.title.trim().length < 5) {
      nextErrors.title = 'Please enter a concise title (at least 5 characters).'
    }
    if (!form.address.trim() || form.address.trim().length < 3) {
      nextErrors.address = 'Please provide a street address or landmark (at least 3 characters).'
    }
    if (!form.description.trim() || form.description.trim().length < 15) {
      nextErrors.description = 'Please describe the issue (at least 15 characters).'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    try {
      let uploadedImages = []
      if (selectedPhotos.length > 0) {
        setUploadStage(`Uploading ${selectedPhotos.length} photo${selectedPhotos.length > 1 ? 's' : ''} to Cloudinary...`)
        const uploadRes = await uploadIssueImages(selectedPhotos.map((item) => item.file))
        uploadedImages = uploadRes?.data?.images || []
      }

      setUploadStage('Saving issue report...')
      const response = await createIssue({
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        address: form.address.trim(),
        description: form.description.trim(),
        images: uploadedImages,
        ...(coords && Number.isFinite(coords.lng) && Number.isFinite(coords.lat)
          ? { location: { type: 'Point', coordinates: [coords.lng, coords.lat] } }
          : {}),
      })

      selectedPhotos.forEach((item) => URL.revokeObjectURL(item.previewUrl))
      const createdId = response?.data?.issue?.id
      showToast('Issue submitted successfully!', 'success')
      navigate(createdId ? `/issues/${createdId}` : '/issues')
    } catch (error) {
      setServerError(error.message || 'Failed to submit issue.')
    } finally {
      setUploadStage('')
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-full bg-civic-bg px-4 py-10 text-civic-text-primary sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="Citizen Reporting"
          title="Report an Issue"
          description="Submit a local infrastructure problem with photos, address, and optional map coordinates."
          theme="citizenDark"
        />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { number: '01', label: 'Report details', icon: FileText },
          { number: '02', label: 'Set the location', icon: MapPin },
          { number: '03', label: 'Description + AI', icon: Sparkles },
          { number: '04', label: 'Supporting photos', icon: Camera },
        ].map((step) => {
          const Icon = step.icon
          return (
            <div key={step.number} className="flex items-center gap-3 rounded-civic-control border border-civic-border bg-civic-surface px-4 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-civic-surface-raised text-civic-emerald">
                <Icon size={17} />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-civic-lime">Step {step.number}</p>
                <p className="text-sm font-medium text-civic-text-secondary">{step.label}</p>
              </div>
            </div>
          )
        })}
      </div>

      <Card variant="citizenDark" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-civic-border bg-civic-surface-raised/50 px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-civic-control bg-emerald-400/10 text-civic-emerald">
              <Sparkles size={18} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-civic-text-primary">Issue Submission Studio</h2>
              <p className="mt-0.5 text-xs text-civic-text-muted">Your report stays in your control until you submit.</p>
            </div>
          </div>
          <Badge variant="darkEmerald">Citizen report</Badge>
        </div>

        <div className="p-5 sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-2.5 rounded-civic-control border border-state-error/25 bg-state-error/10 p-4 text-sm text-red-200"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-state-error" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8" noValidate>
            <section aria-labelledby="report-details-heading" className="space-y-5">
              <div className="border-b border-civic-border pb-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-civic-lime">01 · Report details</p>
                <h2 id="report-details-heading" className="mt-1 text-lg font-semibold text-civic-text-primary">Describe what needs attention</h2>
                <p className="mt-1 text-sm text-civic-text-muted">Clear details help the right people understand the issue.</p>
              </div>

              <FormField
                id="issue-title"
                label="Issue title"
                hint="Use a short, specific title that helps neighbours recognize the issue."
                error={errors.title}
                required
              >
                <Input
                  id="issue-title"
                  name="title"
                  type="text"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="e.g., Collapsed drain cover near Market Cross"
                  invalid={Boolean(errors.title)}
                  aria-describedby={errors.title ? 'issue-title-error' : 'issue-title-hint'}
                />
              </FormField>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField id="issue-category" label="Category">
                  <Select
                    id="issue-category"
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                  >
                    {ISSUE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </Select>
                </FormField>

                <FormField
                  id="issue-priority"
                  label="Reported urgency"
                  hint="Choose the level that best reflects the impact you see."
                >
                  <Select
                    id="issue-priority"
                    name="priority"
                    value={form.priority}
                    onChange={handleChange}
                    aria-describedby="issue-priority-hint"
                  >
                    {ISSUE_PRIORITIES.map((priority) => (
                      <option key={priority.value} value={priority.value}>{priority.label}</option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField
                id="issue-address"
                label="Address or landmark"
                hint="A street, ward, or nearby landmark is required. A map pin is optional."
                error={errors.address}
                required
              >
                <div className="relative">
                  <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-emerald" />
                  <Input
                    id="issue-address"
                    name="address"
                    type="text"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Street, ward, or nearby landmark"
                    className="pl-10"
                    invalid={Boolean(errors.address)}
                    aria-describedby={errors.address ? 'issue-address-error' : 'issue-address-hint'}
                  />
                </div>
              </FormField>
            </section>

            <section aria-labelledby="location-heading" className="space-y-4 border-t border-civic-border pt-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-civic-lime">02 · Location</p>
                <h2 id="location-heading" className="mt-1 text-lg font-semibold text-civic-text-primary">Pin the issue on the map</h2>
                <p className="mt-1 text-sm text-civic-text-muted">Selecting a pin is optional; the address above is still required.</p>
              </div>
              <div className="rounded-civic-card border border-civic-border bg-civic-surface-raised/60 p-4 sm:p-5">
                <LocationPicker value={coords} onChange={setCoords} />
              </div>
            </section>

            <section aria-labelledby="description-heading" className="space-y-5 border-t border-civic-border pt-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-civic-lime">03 · Description and assistance</p>
                <h2 id="description-heading" className="mt-1 text-lg font-semibold text-civic-text-primary">Add useful context</h2>
                <p className="mt-1 text-sm text-civic-text-muted">Mention severity, safety impact, and how long the issue has persisted.</p>
              </div>
              <FormField
                id="issue-description"
                label="Issue description"
                hint="At least 15 characters. Review any AI suggestions before applying them."
                error={errors.description}
                required
              >
                <Textarea
                  id="issue-description"
                  name="description"
                  rows={5}
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe the severity, safety impact, and how long it has persisted..."
                  invalid={Boolean(errors.description)}
                  aria-describedby={errors.description ? 'issue-description-error' : 'issue-description-hint'}
                />
              </FormField>

              <IssueAiAssistance
                title={form.title}
                description={form.description}
                location={coords}
                onApplyCategory={(value) => applyAiSuggestion('category', value)}
                onApplyPriority={(value) => applyAiSuggestion('priority', value)}
                onApplyDescription={(value) => applyAiSuggestion('description', value)}
              />
            </section>

            <section aria-labelledby="photos-heading" className="space-y-4 border-t border-civic-border pt-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-civic-lime">04 · Supporting evidence</p>
                  <h2 id="photos-heading" className="mt-1 flex items-center gap-2 text-lg font-semibold text-civic-text-primary">
                    <Camera size={18} className="text-civic-emerald" />
                    Photos ({selectedPhotos.length}/{MAX_FILES})
                  </h2>
                  <p className="mt-1 text-sm text-civic-text-muted">
                    JPEG, PNG, WEBP, or GIF up to 5 MB each. Upload begins when you submit.
                  </p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-civic-control border border-civic-border-strong bg-civic-surface-raised px-3.5 py-2.5 text-sm font-semibold text-civic-text-secondary transition hover:bg-civic-surface-overlay hover:text-civic-emerald focus-within:ring-2 focus-within:ring-focus-ring">
                  <UploadCloud size={16} className="text-civic-emerald" />
                  Add photos
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              {photoError && (
                <p className="rounded-lg border border-state-error/25 bg-state-error/10 px-3 py-2 text-sm text-red-200" role="alert">
                  {photoError}
                </p>
              )}

              {selectedPhotos.length > 0 && (
                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                  {selectedPhotos.map((photo, idx) => (
                    <div key={photo.previewUrl} className="relative overflow-hidden rounded-xl border border-civic-border bg-civic-surface-raised">
                      <img src={photo.previewUrl} alt={photo.name} className="h-28 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeSelectedPhoto(idx)}
                        aria-label={`Remove ${photo.name}`}
                        className="absolute right-2 top-2 rounded-full bg-civic-bg/90 p-1.5 text-civic-text-primary transition hover:text-state-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                      >
                        <X size={13} />
                      </button>
                      <p className="truncate px-2.5 py-2 text-[11px] text-civic-text-muted">
                        {photo.name} · {photo.sizeKb} KB
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="flex flex-col-reverse gap-3 border-t border-civic-border pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div aria-live="polite">
                {uploadStage && <p className="text-sm font-medium text-civic-emerald">{uploadStage}</p>}
              </div>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                <Button to="/issues" variant="outlineDark" className="w-full sm:w-auto">
                  Cancel
                </Button>
                <Button type="submit" variant="primaryDark" disabled={submitting} className="w-full sm:w-auto">
                  {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <UploadCloud size={16} />}
                  {submitting ? (uploadStage || 'Submitting...') : 'Submit Report'}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </Card>
      </div>
    </div>
  )
}

export default ReportIssue

import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  MapPin,
  MessageSquare,
  ThumbsUp,
  Clock,
  User,
  Building2,
  Trash2,
  AlertCircle,
  Loader2,
  Send,
  Upload,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import Badge from '../components/common/Badge'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import Textarea from '../components/common/Textarea'
import IssueMap from '../components/map/IssueMap'
import {
  addIssueComment,
  deleteIssue,
  fetchIssueById,
  fetchIssueComments,
  supportIssue,
  submitResolutionEvidence,
} from '../services/issueService'
import { uploadIssueImages } from '../services/mediaService'
import {
  getPriorityLabel,
  getPriorityStyle,
  getStatusLabel,
  getStatusStyle,
} from '../utils/issueMeta'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'

const ALLOWED_EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_EVIDENCE_SIZE_BYTES = 5 * 1024 * 1024

function IssueDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAuthenticated, isAdmin } = useAuth()
  const { showToast } = useToast()

  const [issue, setIssue] = useState(null)
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [supporting, setSupporting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [commentBody, setCommentBody] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [evidenceFiles, setEvidenceFiles] = useState([])
  const [evidenceNote, setEvidenceNote] = useState('')
  const [evidenceError, setEvidenceError] = useState('')
  const [evidenceSubmitting, setEvidenceSubmitting] = useState(false)
  const evidenceFormRef = useRef(null)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.resolve()
      .then(() => {
        if (cancelled) return null
        setLoading(true)
        setError('')
        return Promise.all([fetchIssueById(id), fetchIssueComments(id)])
      })
      .then((res) => {
        if (cancelled || !res) return
        const [issueRes, commentsRes] = res
        setIssue(issueRes?.data?.issue || null)
        setComments(commentsRes?.data?.comments || [])
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load issue details.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, reloadKey])

  const loadIssueAndComments = () => setReloadKey((k) => k + 1)

  const handleSupport = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/issues/${id}` } } })
      return
    }

    setSupporting(true)
    try {
      const response = await supportIssue(id)
      setIssue(response?.data?.issue || issue)
      showToast('Thank you for supporting this report!', 'success')
    } catch (err) {
      showToast(err.message || 'Unable to record support.', 'warning')
    } finally {
      setSupporting(false)
    }
  }

  const handleAddComment = async (e) => {
    e.preventDefault()
    if (!commentBody.trim()) return

    setCommentSubmitting(true)
    try {
      const response = await addIssueComment(id, { body: commentBody.trim() })
      const created = response?.data?.comment
      if (created) {
        setComments((prev) => [...prev, created])
      }
      setCommentBody('')
      showToast('Comment posted.', 'success')
    } catch (err) {
      showToast(err.message || 'Failed to post comment.', 'warning')
    } finally {
      setCommentSubmitting(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await deleteIssue(id)
      showToast('Issue deleted.', 'info')
      navigate('/issues')
    } catch (err) {
      showToast(err.message || 'Unable to delete issue.', 'warning')
      setDeleting(false)
    }
  }

  const handleEvidenceSubmit = async (event) => {
    event.preventDefault()
    if (evidenceFiles.length === 0) return

    setEvidenceError('')
    setEvidenceSubmitting(true)
    try {
      const uploadResponse = await uploadIssueImages(evidenceFiles)
      const images = uploadResponse?.data?.images
      if (!Array.isArray(images) || images.length === 0) {
        throw new Error('Image upload completed without returning evidence files.')
      }
      const response = await submitResolutionEvidence(id, { images, note: evidenceNote.trim() })
      if (response?.data?.issue) setIssue(response.data.issue)
      setEvidenceFiles([])
      setEvidenceNote('')
      setEvidenceError('')
      evidenceFormRef.current?.reset()
      showToast('Evidence submitted for administrator review.', 'success')
    } catch (submitError) {
      const message = submitError.message || 'Unable to submit resolution evidence.'
      setEvidenceError(message)
      showToast(message, 'warning')
    } finally {
      setEvidenceSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 bg-civic-bg px-6 text-civic-text-muted">
        <Loader2 size={28} className="animate-spin text-civic-emerald" />
        <p className="text-sm font-medium">Loading issue details...</p>
      </div>
    )
  }

  if (error || !issue) {
    return (
      <div className="min-h-full bg-civic-bg px-4 py-16 text-civic-text-primary sm:px-6">
        <div className="mx-auto max-w-3xl">
        <Link
          to="/issues"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-civic-emerald hover:text-civic-emerald-hover"
        >
          <ArrowLeft size={16} />
          Back to Explore Issues
        </Link>
        <Card variant="citizenDark" className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-state-error/20 bg-state-error/10 text-state-error">
            <AlertCircle size={24} />
          </div>
          <h1 className="text-xl font-bold text-civic-text-primary">Issue Unavailable</h1>
          <p className="mt-2 text-sm text-civic-text-secondary">{error || 'Issue not found.'}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button variant="outlineDark" size="sm" onClick={loadIssueAndComments}>Retry</Button>
            <Button to="/issues" variant="primaryDark" size="sm">Browse Issues</Button>
          </div>
        </Card>
        </div>
      </div>
    )
  }

  const isOwner = Boolean(user?.id && issue.reportedBy?.id === user.id)
  const canDelete = (isOwner && issue.status === 'reported') || isAdmin
  const evidenceItems = Array.isArray(issue.resolutionEvidence) ? issue.resolutionEvidence : []
  const hasPendingEvidence = evidenceItems.some((item) => item.reviewStatus === 'pending')
  const canSubmitEvidence =
    isOwner &&
    ['in_progress', 'reopened'].includes(issue.status) &&
    !hasPendingEvidence
  const statusClass = getStatusStyle(issue.status, 'citizenDark')
  const priorityClass = getPriorityStyle(issue.priority, 'citizenDark')

  return (
    <div className="min-h-full bg-civic-bg px-4 py-10 text-civic-text-primary sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
      <Link
        to="/issues"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-civic-emerald hover:text-civic-emerald-hover"
      >
        <ArrowLeft size={16} />
        Back to Explore Issues
      </Link>

      <PageHeader
        eyebrow={`${issue.category} · Reported ${new Date(issue.createdAt).toLocaleDateString()}`}
        title={issue.title}
        theme="citizenDark"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant={issue.hasSupported ? 'secondaryDark' : 'primaryDark'}
              size="sm"
              disabled={supporting || issue.hasSupported}
              onClick={handleSupport}
            >
              <ThumbsUp size={16} />
              {issue.hasSupported ? `Supported (${issue.supportCount})` : `Support (${issue.supportCount})`}
            </Button>
            {canDelete && (
              <Button
                variant="outlineDark"
                size="sm"
                disabled={deleting}
                onClick={handleDelete}
                className="text-state-error hover:border-state-error/40 hover:bg-state-error/10"
              >
                <Trash2 size={15} />
                {deleting ? 'Deleting...' : 'Delete'}
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-8 flex flex-wrap items-center gap-2.5">
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusClass}`}>
          {getStatusLabel(issue.status)}
        </span>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${priorityClass}`}>
          {getPriorityLabel(issue.priority)} Priority
        </span>
        {issue.department && <Badge variant="darkNeutral">{issue.department}</Badge>}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          <Card variant="citizenDark" className="p-6">
            <h2 className="mb-3 text-base font-bold text-civic-text-primary">Description</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-civic-text-secondary">
              {issue.description}
            </p>

            {Array.isArray(issue.images) && issue.images.length > 0 && (
              <div className="mt-6">
                <h3 className="mb-3 text-sm font-semibold text-civic-text-primary">
                  Submitted Photos ({issue.images.length})
                </h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {issue.images.map((img, idx) => (
                    <a
                      key={`${img.url}-${idx}`}
                      href={img.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group block overflow-hidden rounded-xl border border-civic-border bg-civic-surface-raised"
                    >
                      <img
                        src={img.url}
                        alt={img.caption || `Issue evidence ${idx + 1}`}
                        className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card variant="citizenDark" className="p-6">
            <div className="mb-4 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-civic-emerald" />
              <h2 className="text-base font-bold text-civic-text-primary">Resolution evidence</h2>
            </div>
            {evidenceItems.length === 0 ? (
              <p className="text-sm text-civic-text-muted">No resolution evidence has been submitted.</p>
            ) : (
              <div className="mb-5 space-y-4">
                {evidenceItems.map((evidence, index) => {
                  const evidenceImages = evidence.images?.length
                    ? evidence.images
                    : evidence.url
                      ? [{ url: evidence.url, publicId: evidence.publicId }]
                      : []
                  const reviewStatus = evidence.reviewStatus || 'pending'
                  const statusStyle = reviewStatus === 'approved'
                    ? 'bg-emerald-400/10 text-emerald-300 border-emerald-400/30'
                    : reviewStatus === 'rejected'
                      ? 'bg-rose-400/10 text-rose-300 border-rose-400/30'
                      : 'bg-amber-400/10 text-amber-300 border-amber-400/30'
                  const StatusIcon = reviewStatus === 'rejected' ? XCircle : CheckCircle2
                  return (
                    <div key={evidence.id || `${evidence.uploadedAt}-${index}`} className="rounded-xl border border-civic-border bg-civic-surface-raised/60 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-civic-text-muted">
                          Submitted {evidence.uploadedAt ? new Date(evidence.uploadedAt).toLocaleString() : ''}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle}`}>
                          <StatusIcon size={13} /> {reviewStatus}
                        </span>
                      </div>
                      {evidence.note && <p className="mt-2 text-sm text-civic-text-secondary">{evidence.note}</p>}
                      {evidenceImages.length > 0 && (
                        <div className="grid sm:grid-cols-2 gap-3 mt-3">
                          {evidenceImages.map((image, imageIndex) => (
                            <a
                              key={`${image.url}-${imageIndex}`}
                              href={image.url}
                              target="_blank"
                              rel="noreferrer"
                              className="block overflow-hidden rounded-lg border border-civic-border"
                            >
                              <img src={image.url} alt={`Resolution evidence ${imageIndex + 1}`} className="w-full h-40 object-cover" />
                            </a>
                          ))}
                        </div>
                      )}
                      {evidence.reviewNote && <p className="mt-3 text-sm text-civic-text-secondary">Review note: {evidence.reviewNote}</p>}
                      {evidence.reviewedAt && (
                        <p className="mt-2 text-xs text-civic-text-muted">
                          Reviewed {evidence.reviewedBy?.name ? `by ${evidence.reviewedBy.name} ` : ''}
                          {new Date(evidence.reviewedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {canSubmitEvidence ? (
              <form ref={evidenceFormRef} onSubmit={handleEvidenceSubmit} className="space-y-3 border-t border-civic-border pt-4">
                {evidenceItems.some((item) => item.reviewStatus === 'rejected') && (
                  <p className="rounded-lg border border-rose-400/25 bg-rose-400/10 p-3 text-sm text-rose-200">
                    Your previous evidence was not accepted. Review the administrator’s note above, then submit new evidence when ready.
                  </p>
                )}
                <p className="text-sm text-civic-text-secondary">
                  Share photos showing the completed repair. An administrator reviews the submission before the issue can be marked resolved.
                </p>
                <label className="block text-xs font-semibold text-civic-text-secondary">
                  Evidence photos (up to 4, JPEG/PNG/WEBP/GIF, max 5 MB each)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    required
                    onChange={(event) => {
                      const selected = Array.from(event.target.files || [])
                      if (selected.length > 4) {
                        const message = 'Select no more than 4 evidence photos.'
                        setEvidenceError(message)
                        showToast(message, 'warning')
                        event.target.value = ''
                        setEvidenceFiles([])
                        return
                      }
                      const invalidType = selected.find((file) => !ALLOWED_EVIDENCE_TYPES.includes(file.type))
                      if (invalidType) {
                        const message = `Unsupported file "${invalidType.name}". Use JPEG, PNG, WEBP, or GIF images.`
                        setEvidenceError(message)
                        showToast(message, 'warning')
                        event.target.value = ''
                        setEvidenceFiles([])
                        return
                      }
                      const oversized = selected.find((file) => file.size > MAX_EVIDENCE_SIZE_BYTES)
                      if (oversized) {
                        const message = `"${oversized.name}" exceeds the 5 MB image size limit.`
                        setEvidenceError(message)
                        showToast(message, 'warning')
                        event.target.value = ''
                        setEvidenceFiles([])
                        return
                      }
                      setEvidenceError('')
                      setEvidenceFiles(selected)
                    }}
                    className="mt-1 block w-full text-sm text-civic-text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-400/10 file:px-3 file:py-2 file:font-semibold file:text-civic-emerald"
                  />
                </label>
                <p className="text-xs text-civic-text-muted">{evidenceFiles.length} photo{evidenceFiles.length === 1 ? '' : 's'} selected.</p>
                {evidenceError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-500/10 border border-red-400/20 text-xs text-red-700 flex items-start gap-2"
                  >
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{evidenceError}</span>
                  </div>
                )}
                <Textarea
                  value={evidenceNote}
                  onChange={(event) => setEvidenceNote(event.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Optional repair details for the reviewer"
                />
                <Button type="submit" size="sm" disabled={evidenceSubmitting || evidenceFiles.length === 0}>
                  <Upload size={15} />
                  {evidenceSubmitting ? 'Uploading evidence...' : 'Submit for review'}
                </Button>
              </form>
            ) : isOwner && hasPendingEvidence ? (
              <p className="border-t border-civic-border pt-4 text-sm text-amber-300">Your evidence is awaiting administrator review.</p>
            ) : isOwner && !['in_progress', 'reopened'].includes(issue.status) ? (
              <p className="border-t border-civic-border pt-4 text-sm text-civic-text-muted">Evidence submission is available while an issue is in progress or reopened.</p>
            ) : null}
          </Card>

          {/* Comments Section */}
          <Card variant="citizenDark" className="p-6">
            <div className="mb-5 flex items-center gap-2">
              <MessageSquare size={18} className="text-civic-emerald" />
              <h2 className="text-base font-bold text-civic-text-primary">
                Community Discussion ({comments.length})
              </h2>
            </div>

            {comments.length === 0 ? (
              <p className="py-4 text-sm text-civic-text-muted">
                No comments yet. Add an update or share helpful local context below.
              </p>
            ) : (
              <div className="space-y-4 mb-6">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className={
                      c.isOfficialNote
                        ? 'rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4'
                        : 'rounded-xl border border-civic-border bg-civic-surface-raised/60 p-4'
                    }
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-civic-text-primary">
                          {c.author?.name || 'Community Member'}
                        </span>
                        {c.isOfficialNote && <Badge variant="darkEmerald">Official Note</Badge>}
                      </div>
                      <span className="text-xs text-civic-text-muted">
                        {new Date(c.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-civic-text-secondary">{c.body}</p>
                  </div>
                ))}
              </div>
            )}

            {isAuthenticated ? (
              <form onSubmit={handleAddComment} className="flex flex-col gap-3 border-t border-civic-border pt-4 sm:flex-row">
                <Input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a comment or local update..."
                  className="flex-1"
                />
                <Button type="submit" size="sm" disabled={commentSubmitting || !commentBody.trim()}>
                  <Send size={15} />
                  {commentSubmitting ? 'Posting...' : 'Post'}
                </Button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3 border-t border-civic-border pt-4">
                <span className="text-sm text-civic-text-muted">Sign in to support or comment on this issue.</span>
                <Button to="/login" size="sm" variant="outlineDark">Sign In</Button>
              </div>
            )}
          </Card>
        </div>

        {/* Metadata & Timeline Column */}
        <div className="space-y-6">
          <Card variant="citizenDark" className="space-y-4 p-6">
            <h2 className="text-base font-bold text-civic-text-primary">Report Metadata</h2>

            <div className="flex items-start gap-3 text-sm">
              <MapPin size={17} className="mt-0.5 shrink-0 text-civic-emerald" />
              <div>
                <p className="font-semibold text-civic-text-primary">Location</p>
                <p className="text-civic-text-secondary">{issue.address}</p>
                {issue.location?.coordinates && (
                  <p className="mt-0.5 text-xs text-civic-text-muted">
                    Lat {issue.location.coordinates[1]}, Lng {issue.location.coordinates[0]}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <User size={17} className="mt-0.5 shrink-0 text-civic-emerald" />
              <div>
                <p className="font-semibold text-civic-text-primary">Reported By</p>
                <p className="text-civic-text-secondary">{issue.reportedBy?.name || 'Citizen'}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <Building2 size={17} className="mt-0.5 shrink-0 text-civic-emerald" />
              <div>
                <p className="font-semibold text-civic-text-primary">Assignment</p>
                <p className="text-civic-text-secondary">
                  {issue.assignedTo?.name || issue.department || 'Unassigned'}
                </p>
              </div>
            </div>

            <div className="border-t border-civic-border pt-4">
              <IssueMap
                location={issue.location}
                title={issue.title}
                address={issue.address}
              />
            </div>
          </Card>

          <Card variant="citizenDark" className="p-6">
            <div className="mb-4 flex items-center gap-2">
              <Clock size={17} className="text-civic-emerald" />
              <h2 className="text-base font-bold text-civic-text-primary">Status Timeline</h2>
            </div>

            {issue.statusHistory?.length > 0 ? (
              <ol className="ml-2 space-y-4 border-l-2 border-civic-border-strong pl-4">
                {issue.statusHistory.map((entry, idx) => (
                  <li key={`${entry.status}-${idx}`} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-civic-emerald ring-4 ring-civic-surface" />
                    <p className="text-xs font-bold text-civic-text-primary">
                      {getStatusLabel(entry.status)}
                    </p>
                    {entry.note && <p className="mt-0.5 text-xs text-civic-text-secondary">{entry.note}</p>}
                    <p className="mt-1 text-[11px] text-civic-text-muted">
                      {entry.changedBy?.name ? `${entry.changedBy.name} · ` : ''}
                      {entry.changedAt ? new Date(entry.changedAt).toLocaleString() : ''}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-civic-text-muted">No history entries recorded.</p>
            )}
          </Card>
        </div>
      </div>
      </div>
    </div>
  )
}

export default IssueDetails

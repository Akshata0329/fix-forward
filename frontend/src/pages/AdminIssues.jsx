import { useEffect, useState } from 'react'
import {
  Search,
  AlertCircle,
  RefreshCw,
  ClipboardList,
  Clock,
  UserCheck,
  Send,
  Sparkles,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Badge from '../components/common/Badge'
import {
  addIssueComment,
  assignAdminIssue,
  fetchAdminAssignees,
  fetchAdminIssues,
  updateAdminIssueStatus,
} from '../services/issueService'
import { assessResolutionEvidence, reviewResolutionEvidence } from '../services/adminService'
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  getPriorityLabel,
  getPriorityStyle,
  getStatusLabel,
  getStatusStyle,
} from '../utils/issueMeta'
import { useToast } from '../hooks/useToast'

const ADMIN_STATUS_TRANSITIONS = {
  reported: ['under_review', 'assigned'],
  under_review: ['reported', 'assigned', 'in_progress'],
  assigned: ['under_review', 'in_progress', 'resolved'],
  in_progress: ['assigned', 'resolved', 'reopened'],
  resolved: ['reopened'],
  reopened: ['assigned', 'in_progress', 'resolved'],
}

function AdminIssues() {
  const { showToast } = useToast()

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [page, setPage] = useState(1)

  const [issues, setIssues] = useState([])
  const [countsByStatus, setCountsByStatus] = useState({})
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 })
  const [assignees, setAssignees] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedIssue, setSelectedIssue] = useState(null)
  const [statusForm, setStatusForm] = useState({ status: 'under_review', priority: 'medium', note: '' })
  const [assignForm, setAssignForm] = useState({ assignedTo: '', department: '', note: '' })
  const [adminNote, setAdminNote] = useState('')
  const [savingStatus, setSavingStatus] = useState(false)
  const [savingAssign, setSavingAssign] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [savingEvidenceId, setSavingEvidenceId] = useState('')
  const [assessingEvidenceId, setAssessingEvidenceId] = useState('')
  const [evidenceReviewNote, setEvidenceReviewNote] = useState('')

  const [reloadKey, setReloadKey] = useState(0)

  const populateFormsForIssue = (issue) => {
    if (!issue) return
    setStatusForm({
      status: issue.status || 'reported',
      priority: issue.priority || 'medium',
      note: '',
    })
    setAssignForm({
      assignedTo: issue.assignedTo?.id || '',
      department: issue.department || '',
      note: '',
    })
    setEvidenceReviewNote('')
  }

  useEffect(() => {
    let cancelled = false
    Promise.resolve()
      .then(() => {
        if (cancelled) return null
        setLoading(true)
        setError('')
        return Promise.all([
          fetchAdminIssues({ search, category, status: statusFilter, page, limit: 10 }),
          fetchAdminAssignees().catch(() => ({ data: { assignees: [] } })),
        ])
      })
      .then((res) => {
        if (cancelled || !res) return
        const [issuesRes, assigneesRes] = res
        const fetchedIssues = issuesRes?.data?.issues || []
        setIssues(fetchedIssues)
        setCountsByStatus(issuesRes?.data?.countsByStatus || {})
        setPagination(issuesRes?.data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 })
        setAssignees(assigneesRes?.data?.assignees || [])

        setSelectedIssue((prev) => {
          const nextSelected = prev
            ? fetchedIssues.find((item) => item.id === prev.id) || fetchedIssues[0] || null
            : fetchedIssues[0] || null
          populateFormsForIssue(nextSelected)
          return nextSelected
        })
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load admin triage queue.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [search, category, statusFilter, page, reloadKey])

  const loadTriageData = () => setReloadKey((k) => k + 1)

  const syncUpdatedIssue = (updated) => {
    setSelectedIssue(updated)
    populateFormsForIssue(updated)
    setIssues((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
  }

  const handleStatusSubmit = async (e) => {
    e.preventDefault()
    if (!selectedIssue) return
    setSavingStatus(true)
    try {
      const res = await updateAdminIssueStatus(selectedIssue.id, statusForm)
      if (res?.data?.issue) {
        syncUpdatedIssue(res.data.issue)
      }
      setStatusForm((prev) => ({ ...prev, note: '' }))
      showToast('Status updated.', 'success')
      loadTriageData()
    } catch (err) {
      showToast(err.message || 'Failed to update status.', 'warning')
    } finally {
      setSavingStatus(false)
    }
  }

  const handleAssignSubmit = async (e) => {
    e.preventDefault()
    if (!selectedIssue) return
    setSavingAssign(true)
    try {
      const res = await assignAdminIssue(selectedIssue.id, {
        assignedTo: assignForm.assignedTo || null,
        department: assignForm.department,
        note: assignForm.note,
      })
      if (res?.data?.issue) {
        syncUpdatedIssue(res.data.issue)
      }
      setAssignForm((prev) => ({ ...prev, note: '' }))
      showToast('Issue assignment saved.', 'success')
      loadTriageData()
    } catch (err) {
      showToast(err.message || 'Failed to assign issue.', 'warning')
    } finally {
      setSavingAssign(false)
    }
  }

  const handleAddOfficialNote = async (e) => {
    e.preventDefault()
    if (!selectedIssue || !adminNote.trim()) return
    setSavingNote(true)
    try {
      await addIssueComment(selectedIssue.id, {
        body: adminNote.trim(),
        isOfficialNote: true,
      })
      setAdminNote('')
      showToast('Official administrative note added to issue thread.', 'success')
    } catch (err) {
      showToast(err.message || 'Failed to post note.', 'warning')
    } finally {
      setSavingNote(false)
    }
  }

  const handleEvidenceReview = async (evidenceId, decision) => {
    if (!selectedIssue) return
    setSavingEvidenceId(evidenceId)
    try {
      const response = await reviewResolutionEvidence(selectedIssue.id, evidenceId, {
        decision,
        note: evidenceReviewNote.trim(),
      })
      if (response?.data?.issue) syncUpdatedIssue(response.data.issue)
      setEvidenceReviewNote('')
      showToast(`Resolution evidence ${decision}.`, 'success')
      loadTriageData()
    } catch (err) {
      showToast(err.message || 'Unable to review resolution evidence.', 'warning')
    } finally {
      setSavingEvidenceId('')
    }
  }

  const handleEvidenceAssessment = async (evidenceId) => {
    if (!selectedIssue) return
    setAssessingEvidenceId(evidenceId)
    try {
      const response = await assessResolutionEvidence(selectedIssue.id, evidenceId)
      if (response?.data?.issue) syncUpdatedIssue(response.data.issue)
      showToast('Advisory AI assessment ready. Make the final decision yourself.', 'success')
      loadTriageData()
    } catch (err) {
      showToast(err.message || 'Unable to assess resolution evidence.', 'warning')
    } finally {
      setAssessingEvidenceId('')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        theme="admin"
        eyebrow="Triage & Assignment"
        title="Issue Management"
        description="Filter incoming citizen reports, assign municipal departments, transition lifecycle statuses, and log administrative notes."
      />

      {/* Status Summary Strip */}
      <div className="grid grid-cols-2 border-y border-admin-border sm:grid-cols-3 lg:grid-cols-6">
        {ISSUE_STATUSES.map((item) => (
          <div key={item.value} className="border-r border-b border-admin-border px-4 py-3 last:border-r-0 lg:border-b-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-admin-text-muted">{item.label}</p>
            <p className="mt-1 text-2xl font-bold text-admin-text-primary tabular-nums">
              {loading || error ? '—' : (countsByStatus[item.value] ?? 0)}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 border-y border-admin-border py-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search by title, description, or address..."
            className="w-full rounded-lg border border-admin-border-strong bg-admin-surface-alt py-2.5 pl-10 pr-4 text-sm text-admin-text-primary placeholder:text-admin-text-muted focus:outline-none focus:ring-2 focus:ring-focus-ring/40"
          />
        </div>

        <select
          aria-label="Admin filter category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value)
            setPage(1)
          }}
          className="rounded-lg border border-admin-border-strong bg-admin-surface-alt px-3.5 py-2.5 text-sm text-admin-text-secondary focus:outline-none focus:ring-2 focus:ring-focus-ring/40"
        >
          <option value="All">All Categories</option>
          {ISSUE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <select
          aria-label="Admin filter status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          className="rounded-lg border border-admin-border-strong bg-admin-surface-alt px-3.5 py-2.5 text-sm text-admin-text-secondary focus:outline-none focus:ring-2 focus:ring-focus-ring/40"
        >
          <option value="All">All Statuses</option>
          {ISSUE_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        <Button variant="adminOutline" size="sm" onClick={loadTriageData}>
          <RefreshCw size={15} />
          Refresh
        </Button>
      </div>

      {error && (
        <Card variant="admin" className="p-6 flex items-center gap-3 border-red-500/40 bg-red-950/20">
          <AlertCircle size={20} className="text-red-400 shrink-0" />
          <div className="flex-1 text-sm text-red-200">{error}</div>
          <Button variant="adminOutline" size="sm" onClick={loadTriageData}>Retry</Button>
        </Card>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Triage List */}
        <Card variant="admin" className="lg:col-span-7 overflow-hidden border-admin-border-strong">
          <div className="flex items-center justify-between border-b border-admin-border px-5 py-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ClipboardList size={17} className="text-emerald-400" />
              Queue ({pagination.total})
            </div>
            <span className="text-xs text-slate-400">
              Page {pagination.page} / {pagination.totalPages}
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-400">Loading triage queue...</div>
          ) : issues.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No issues match the current admin filters.
            </div>
          ) : (
            <div className="divide-y divide-admin-border">
              {issues.map((issue) => {
                const isSelected = selectedIssue?.id === issue.id
                return (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      setSelectedIssue(issue)
                      populateFormsForIssue(issue)
                    }}
                    className={`w-full text-left p-4 transition cursor-pointer ${
                      isSelected ? 'bg-admin-emerald/10' : 'hover:bg-admin-surface-raised/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">{issue.title}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {issue.category} · {issue.address}
                        </p>
                      </div>
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${getStatusStyle(issue.status, 'admin')}`}>
                        {getStatusLabel(issue.status)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${getPriorityStyle(issue.priority, 'admin')}`}>
                        {getPriorityLabel(issue.priority)}
                      </span>
                      <Badge variant="adminSlate">
                        {issue.supportCount} supports
                      </Badge>
                      {issue.department && (
                        <Badge variant="adminEmerald">{issue.department}</Badge>
                      )}
                      {(issue.resolutionEvidence || []).some((entry) => entry.reviewStatus === 'pending') && (
                        <Badge variant="adminAmber">Pending evidence</Badge>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="px-5 py-3 border-t border-[#1e3352] flex items-center justify-between">
              <Button
                variant="adminOutline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="adminOutline"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </Card>

        {/* Inspection & Action Panel */}
        <div className="lg:col-span-5 space-y-5">
          {!selectedIssue ? (
            <Card variant="admin" className="p-6 text-sm text-slate-400">
              Select an issue from the queue to inspect details, assign ownership, or update status.
            </Card>
          ) : (
            <>
              <Card variant="admin" className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-bold text-white">{selectedIssue.title}</h2>
                  <Badge variant="adminEmerald">{getStatusLabel(selectedIssue.status)}</Badge>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{selectedIssue.description}</p>
                <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-[#1e3352]">
                  <p><strong className="text-slate-200">Address:</strong> {selectedIssue.address}</p>
                  <p><strong className="text-slate-200">Reporter:</strong> {selectedIssue.reportedBy?.name || 'Citizen'}</p>
                  <p><strong className="text-slate-200">Assigned:</strong> {selectedIssue.assignedTo?.name || 'Unassigned'}</p>
                </div>
              </Card>

              {/* Assignment Form */}
              <Card variant="admin" className="p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white mb-4">
                  <UserCheck size={16} className="text-emerald-400" />
                  Assign Department & Owner
                </div>
                <form onSubmit={handleAssignSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Assignee (Admin)</label>
                    <select
                      value={assignForm.assignedTo}
                      onChange={(e) => setAssignForm((p) => ({ ...p, assignedTo: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                    >
                      <option value="">Unassigned</option>
                      {assignees.map((a) => (
                        <option key={a.id} value={a.id}>{a.name} ({a.email})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Department</label>
                    <input
                      type="text"
                      value={assignForm.department}
                      onChange={(e) => setAssignForm((p) => ({ ...p, department: e.target.value }))}
                      placeholder="e.g., Public Works & Roads"
                      className="w-full px-3 py-2 rounded-xl bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Assignment Note</label>
                    <input
                      type="text"
                      value={assignForm.note}
                      onChange={(e) => setAssignForm((p) => ({ ...p, note: e.target.value }))}
                      placeholder="Optional dispatch note..."
                      className="w-full px-3 py-2 rounded-xl bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                    />
                  </div>

                  <Button type="submit" variant="adminPrimary" size="sm" disabled={savingAssign} className="w-full">
                    {savingAssign ? 'Saving Assignment...' : 'Save Assignment'}
                  </Button>
                </form>
              </Card>

              {/* Status Transition Form */}
              <Card variant="admin" className="p-5">
                <h3 className="text-sm font-semibold text-white mb-4">Update Status & Priority</h3>
                <form onSubmit={handleStatusSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Status</label>
                      <select
                        value={statusForm.status}
                        onChange={(e) => setStatusForm((p) => ({ ...p, status: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                      >
                        {ISSUE_STATUSES.map((s) => {
                          const allowedNext = ADMIN_STATUS_TRANSITIONS[selectedIssue.status] || []
                          const isSelectable = s.value === selectedIssue.status || allowedNext.includes(s.value)
                          return (
                            <option key={s.value} value={s.value} disabled={!isSelectable}>
                              {s.label}
                            </option>
                          )
                        })}
                      </select>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Next valid:{' '}
                        {(ADMIN_STATUS_TRANSITIONS[selectedIssue.status] || [])
                          .map((value) => getStatusLabel(value))
                          .join(', ') || 'None'}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Priority</label>
                      <select
                        value={statusForm.priority}
                        onChange={(e) => setStatusForm((p) => ({ ...p, priority: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                      >
                        {ISSUE_PRIORITIES.map((p) => (
                          <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">History Note</label>
                    <input
                      type="text"
                      value={statusForm.note}
                      onChange={(e) => setStatusForm((p) => ({ ...p, note: e.target.value }))}
                      placeholder="Reason for status transition..."
                      className="w-full px-3 py-2 rounded-xl bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                    />
                  </div>

                  <Button type="submit" variant="adminPrimary" size="sm" disabled={savingStatus} className="w-full">
                    {savingStatus ? 'Updating Status...' : 'Update Status'}
                  </Button>
                </form>
              </Card>

              {/* Official Public Note */}
              <Card variant="admin" className="p-5">
                <h3 className="text-sm font-semibold text-white mb-3">Post Official Comment</h3>
                <form onSubmit={handleAddOfficialNote} className="flex gap-2">
                  <input
                    type="text"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Official update visible on issue details..."
                    className="flex-1 px-3 py-2 rounded-xl bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                  />
                  <Button type="submit" variant="adminOutline" size="sm" disabled={savingNote || !adminNote.trim()}>
                    <Send size={14} />
                  </Button>
                </form>
              </Card>

              {(selectedIssue.resolutionEvidence || []).length > 0 && (
                <Card variant="admin" className="p-5">
                  <h3 className="text-sm font-semibold text-white mb-4">Resolution evidence review</h3>
                  <div className="space-y-4">
                    {selectedIssue.resolutionEvidence.map((evidence, index) => {
                      const evidenceImages = evidence.images?.length
                        ? evidence.images
                        : evidence.url
                          ? [{ url: evidence.url }]
                          : []
                      const isPending = (evidence.reviewStatus || 'pending') === 'pending'
                      const assessment = evidence.aiAssessment
                      return (
                        <div key={evidence.id || `${evidence.uploadedAt}-${index}`} className="rounded-xl border border-[#1e3352] bg-[#091426] p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-slate-400">
                              Submitted {evidence.uploadedAt ? new Date(evidence.uploadedAt).toLocaleString() : ''}
                            </span>
                            <span className={`text-xs font-semibold capitalize ${evidence.reviewStatus === 'approved' ? 'text-emerald-300' : evidence.reviewStatus === 'rejected' ? 'text-rose-300' : 'text-amber-300'}`}>
                              {evidence.reviewStatus || 'pending'}
                            </span>
                          </div>
                          {evidence.note && <p className="text-sm text-slate-200 mt-2">{evidence.note}</p>}
                          {evidenceImages.length > 0 && (
                            <div className="grid grid-cols-2 gap-2 mt-3">
                              {evidenceImages.map((image, imageIndex) => (
                                <a
                                  key={`${image.url}-${imageIndex}`}
                                  href={image.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg overflow-hidden border border-[#1e3352]"
                                >
                                  <img src={image.url} alt={`Resolution evidence ${imageIndex + 1}`} className="w-full h-28 object-cover" />
                                </a>
                              ))}
                            </div>
                          )}
                          {evidence.reviewNote && <p className="text-xs text-slate-400 mt-2">Review note: {evidence.reviewNote}</p>}
                          {isPending && (
                            <div className="mt-3 space-y-2">
                              {assessment ? (
                                <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                                      <Sparkles size={14} /> AI assessment · advisory only
                                    </p>
                                    <span className="text-[11px] text-slate-400">
                                      {assessment.outcome?.replaceAll('_', ' ')} · {Math.round(assessment.confidence * 100)}% confidence
                                    </span>
                                  </div>
                                  <p className="mt-2 text-xs leading-relaxed text-slate-200">{assessment.reasoning}</p>
                                  {assessment.addressedAspects?.length > 0 && (
                                    <div className="mt-2">
                                      <p className="text-[11px] font-semibold text-emerald-300">Appears addressed</p>
                                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-300">
                                        {assessment.addressedAspects.map((item) => <li key={item}>{item}</li>)}
                                      </ul>
                                    </div>
                                  )}
                                  {assessment.missingOrContradictoryEvidence?.length > 0 && (
                                    <div className="mt-2">
                                      <p className="text-[11px] font-semibold text-amber-300">Missing or contradictory</p>
                                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-300">
                                        {assessment.missingOrContradictoryEvidence.map((item) => <li key={item}>{item}</li>)}
                                      </ul>
                                    </div>
                                  )}
                                  {assessment.limitations?.length > 0 && (
                                    <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                                      Limitations: {assessment.limitations.join(' ')}
                                    </p>
                                  )}
                                  <p className="mt-2 text-[10px] text-slate-500">
                                    {assessment.imageAnalysisPerformed ? 'Image content was sent for visual analysis.' : 'No image visual analysis was performed.'}
                                    {assessment.analyzedAt ? ` Assessed ${new Date(assessment.analyzedAt).toLocaleString()}` : ''}
                                    {assessment.analyzedBy?.name ? ` by ${assessment.analyzedBy.name}` : ''}
                                  </p>
                                </div>
                              ) : (
                                <Button
                                  variant="adminOutline"
                                  size="sm"
                                  disabled={Boolean(assessingEvidenceId)}
                                  onClick={() => handleEvidenceAssessment(evidence.id)}
                                >
                                  <Sparkles size={14} />
                                  {assessingEvidenceId === evidence.id ? 'Assessing evidence…' : 'Get AI assessment'}
                                </Button>
                              )}
                              <textarea
                                value={evidenceReviewNote}
                                onChange={(event) => setEvidenceReviewNote(event.target.value)}
                                maxLength={500}
                                rows={2}
                                placeholder="Optional decision note or reason for overriding the AI"
                                className="w-full px-3 py-2 rounded-lg bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  variant="adminPrimary"
                                  size="sm"
                                  disabled={Boolean(savingEvidenceId)}
                                  onClick={() => handleEvidenceReview(evidence.id, 'approved')}
                                >
                                  <CheckCircle2 size={14} />
                                  {savingEvidenceId === evidence.id ? 'Saving...' : 'Approve & resolve'}
                                </Button>
                                <Button
                                  variant="adminOutline"
                                  size="sm"
                                  disabled={Boolean(savingEvidenceId)}
                                  onClick={() => handleEvidenceReview(evidence.id, 'rejected')}
                                >
                                  <XCircle size={14} /> Reject
                                </Button>
                              </div>
                              <p className="text-[11px] text-slate-500">
                                The AI assessment is advisory. Your approval or rejection is the final decision.
                              </p>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </Card>
              )}

              {/* Status History */}
              <Card variant="admin" className="p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
                  <Clock size={15} className="text-emerald-400" />
                  Status History
                </div>
                <ol className="space-y-3 border-l border-[#1e3352] pl-3 ml-1">
                  {(selectedIssue.statusHistory || []).map((entry, idx) => (
                    <li key={`${entry.status}-${idx}`} className="text-xs">
                      <p className="font-semibold text-emerald-300">{getStatusLabel(entry.status)}</p>
                      {entry.note && <p className="text-slate-300 mt-0.5">{entry.note}</p>}
                      <p className="text-slate-500 mt-0.5">
                        {entry.changedBy?.name ? `${entry.changedBy.name} · ` : ''}
                        {entry.changedAt ? new Date(entry.changedAt).toLocaleString() : ''}
                      </p>
                    </li>
                  ))}
                </ol>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default AdminIssues

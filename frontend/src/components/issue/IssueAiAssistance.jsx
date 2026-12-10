import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CircleHelp,
  LoaderCircle,
  MapPin,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Badge from '../common/Badge'
import Button from '../common/Button'
import Card from '../common/Card'
import Textarea from '../common/Textarea'
import {
  analyzeIssueDraft,
  enhanceIssueDraft,
  fetchAiStatus,
  findIssueDuplicates,
} from '../../services/aiService'
import {
  getPriorityLabel,
  getPriorityStyle,
  getStatusLabel,
  getStatusStyle,
} from '../../utils/issueMeta'

function getDraftKey(title, description, location) {
  return JSON.stringify({
    title,
    description,
    lat: location?.lat ?? null,
    lng: location?.lng ?? null,
  })
}

function IssueAiAssistance({ title, description, location, onApplyCategory, onApplyPriority, onApplyDescription }) {
  const [availability, setAvailability] = useState({ loading: true, available: false, error: '' })
  const [activeAction, setActiveAction] = useState('')
  const [actionError, setActionError] = useState(null)
  const [analysisEntry, setAnalysisEntry] = useState(null)
  const [enhancementEntry, setEnhancementEntry] = useState(null)
  const [duplicateEntry, setDuplicateEntry] = useState(null)
  const requestId = useRef(0)
  const draftKey = getDraftKey(title, description, location)
  const currentDraftKey = useRef(draftKey)
  const hasDraft = Boolean(title.trim() || description.trim())

  useEffect(() => {
    currentDraftKey.current = draftKey
  }, [draftKey])

  useEffect(() => {
    let cancelled = false
    fetchAiStatus()
      .then((response) => {
        if (cancelled) return
        if (!response?.data || typeof response.data.available !== 'boolean') {
          throw new Error('The AI status service returned an unexpected response.')
        }
        setAvailability({
          loading: false,
          available: response.data.available,
          provider: response.data.provider,
          message: response.data.message || '',
          error: '',
        })
      })
      .catch((error) => {
        if (!cancelled) {
          setAvailability({
            loading: false,
            available: false,
            error: error.message || 'Could not check AI service availability.',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const runAction = async (action, operation, onSuccess) => {
    const requestKey = draftKey
    const currentRequestId = ++requestId.current
    setActiveAction(action)
    setActionError(null)
    try {
      const result = await operation()
      if (currentDraftKey.current !== requestKey || requestId.current !== currentRequestId) return
      onSuccess(result)
    } catch (error) {
      if (currentDraftKey.current === requestKey && requestId.current === currentRequestId) {
        setActionError({ draftKey: requestKey, message: error.message || 'AI assistance could not complete this request.' })
      }
    } finally {
      if (requestId.current === currentRequestId) setActiveAction('')
    }
  }

  const requestPayload = { title, description }
  const duplicatePayload = {
    ...requestPayload,
    ...(location && Number.isFinite(location.lat) && Number.isFinite(location.lng)
      ? { location: { type: 'Point', coordinates: [location.lng, location.lat] } }
      : {}),
  }
  const analysis = analysisEntry?.draftKey === draftKey ? analysisEntry.data : null
  const enhancement = enhancementEntry?.draftKey === draftKey ? enhancementEntry : null
  const duplicateResult = duplicateEntry?.draftKey === draftKey ? duplicateEntry.data : null
  const visibleError = actionError?.draftKey === draftKey ? actionError.message : ''
  const actionsDisabled = availability.loading || !availability.available || !hasDraft || Boolean(activeAction)

  const handleAnalyze = () => runAction(
    'analyze',
    async () => (await analyzeIssueDraft(requestPayload)).data.analysis,
    (result) => setAnalysisEntry({ draftKey, data: result }),
  )

  const handleEnhance = () => runAction(
    'enhance',
    async () => (await enhanceIssueDraft(requestPayload)).data.enhancement,
    (result) => setEnhancementEntry({
      draftKey,
      data: result,
      editedDescription: result.improvedDescription,
    }),
  )

  const handleFindDuplicates = () => runAction(
    'duplicates',
    async () => (await findIssueDuplicates(duplicatePayload)).data,
    (result) => setDuplicateEntry({ draftKey, data: result }),
  )

  const updateEnhancedText = (value) => {
    setEnhancementEntry((current) => (
      current?.draftKey === draftKey ? { ...current, editedDescription: value } : current
    ))
  }

  return (
    <Card variant="citizenDark" className="overflow-hidden border-civic-border-strong">
      <div className="border-b border-civic-border bg-gradient-to-r from-emerald-400/10 via-civic-surface to-lime-300/5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-civic-border bg-civic-surface-raised text-civic-emerald">
              <Sparkles size={19} />
            </span>
            <div>
              <h2 className="font-semibold text-civic-text-primary">AI report assistant</h2>
              <p className="mt-1 text-xs leading-5 text-civic-text-muted">
                Review optional suggestions before applying them. Your report is never changed automatically.
              </p>
            </div>
          </div>
          {!availability.loading && availability.available && (
            <Badge variant="darkEmerald">{availability.provider || 'AI'} configured</Badge>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {availability.loading ? (
          <p className="flex items-center gap-2 text-sm text-civic-text-muted" role="status">
            <LoaderCircle size={16} className="animate-spin text-civic-emerald" />
            Checking AI availability...
          </p>
        ) : availability.error ? (
          <div className="flex items-start gap-2 rounded-xl border border-state-warning/30 bg-state-warning/10 p-3 text-xs leading-5 text-amber-200" role="alert">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-state-warning" />
            <span>AI status could not be checked: {availability.error}</span>
          </div>
        ) : !availability.available ? (
          <div className="flex items-start gap-2 rounded-xl border border-state-warning/30 bg-state-warning/10 p-3 text-xs leading-5 text-amber-200" role="status">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-state-warning" />
            <span>{availability.message || 'AI assistance is not configured on the backend. You can still submit your report normally.'}</span>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondaryDark" onClick={handleAnalyze} disabled={actionsDisabled}>
                {activeAction === 'analyze' ? <LoaderCircle size={15} className="animate-spin" /> : <Sparkles size={15} />}
                {activeAction === 'analyze' ? 'Analyzing...' : 'Analyze report'}
              </Button>
              <Button size="sm" variant="secondaryDark" onClick={handleEnhance} disabled={actionsDisabled}>
                {activeAction === 'enhance' ? <LoaderCircle size={15} className="animate-spin" /> : <CircleHelp size={15} />}
                {activeAction === 'enhance' ? 'Improving...' : 'Improve description'}
              </Button>
              <Button size="sm" variant="outlineDark" onClick={handleFindDuplicates} disabled={actionsDisabled}>
                {activeAction === 'duplicates' ? <LoaderCircle size={15} className="animate-spin" /> : <MapPin size={15} />}
                {activeAction === 'duplicates' ? 'Checking...' : 'Find similar reports'}
              </Button>
            </div>
            <p className="text-[11px] leading-5 text-civic-text-muted">
              These actions send the title and description to the configured AI provider. Images and account details are not sent; coordinates are used only to find nearby reports.
            </p>
          </>
        )}

        {visibleError && (
          <div className="flex items-start gap-2 rounded-xl border border-state-error/25 bg-state-error/10 p-3 text-xs leading-5 text-red-200" role="alert">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-state-error" />
            <span>{visibleError}</span>
          </div>
        )}

        {analysis && (
          <section className="rounded-xl border border-civic-border-strong bg-civic-surface-raised/70 p-4" aria-label="AI report analysis">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-civic-text-primary">Report analysis</h3>
              <span className="rounded-full border border-civic-border bg-civic-surface-overlay px-2.5 py-1 text-xs font-medium text-civic-emerald">
                {Math.round(analysis.confidenceScore * 100)}% AI confidence estimate
              </span>
            </div>
            <p className="mt-2 text-sm leading-5 text-civic-text-secondary">{analysis.summary}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-civic-border bg-civic-surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-civic-text-muted">Suggested category</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-civic-text-primary">{analysis.category}</span>
                  <Button size="sm" variant="outlineDark" onClick={() => onApplyCategory(analysis.category)}>
                    <Check size={14} /> Use category
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border border-civic-border bg-civic-surface p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-civic-text-muted">Suggested priority</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${getPriorityStyle(analysis.priority, 'citizenDark')}`}>
                    {getPriorityLabel(analysis.priority)}
                  </span>
                  <Button size="sm" variant="outlineDark" onClick={() => onApplyPriority(analysis.priority)}>
                    <Check size={14} /> Use priority
                  </Button>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-5 text-civic-text-secondary">{analysis.explanation}</p>
            <p className="mt-1 text-xs leading-5 text-civic-text-secondary">
              <span className="font-semibold text-civic-text-primary">Priority rationale:</span> {analysis.priorityRationale}
            </p>
            <details className="mt-3 text-xs text-civic-text-secondary">
              <summary className="cursor-pointer font-semibold text-civic-emerald">View priority criteria</summary>
              <p className="mt-2 leading-5">
                Critical: imminent danger to life or serious harm. High: active safety hazard or major essential-service disruption. Medium: moderate functional impact. Low: minor, non-urgent maintenance.
              </p>
            </details>
          </section>
        )}

        {enhancement && (
          <section className="rounded-xl border border-civic-border-strong bg-civic-surface-raised/70 p-4" aria-label="AI description enhancement">
            <h3 className="text-sm font-semibold text-civic-text-primary">Review improved description</h3>
            <Textarea
              rows={4}
              value={enhancement.editedDescription}
              onChange={(event) => updateEnhancedText(event.target.value)}
              aria-label="Edit AI improved description"
              className="mt-2"
            />
            {(enhancement.data.missingInformation.length > 0 || enhancement.data.followUpQuestions.length > 0) && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {enhancement.data.missingInformation.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-civic-text-primary">Details that may help</h4>
                    <ul className="mt-1 list-inside list-disc space-y-1 text-xs text-civic-text-secondary">
                      {enhancement.data.missingInformation.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                )}
                {enhancement.data.followUpQuestions.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-civic-text-primary">Questions to consider</h4>
                    <ul className="mt-1 list-inside list-disc space-y-1 text-xs text-civic-text-secondary">
                      {enhancement.data.followUpQuestions.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <Button
              size="sm"
              className="mt-3"
              onClick={() => onApplyDescription(enhancement.editedDescription)}
              disabled={!enhancement.editedDescription.trim()}
            >
              <Check size={14} /> Use this description
            </Button>
          </section>
        )}

        {duplicateResult && (
          <section className="rounded-xl border border-civic-border-strong bg-civic-surface-raised/70 p-4" aria-label="Possible duplicate reports">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-civic-text-primary">Possible similar reports</h3>
              <span className="text-xs text-civic-text-muted">
                Compared {duplicateResult.candidatesConsidered} existing report{duplicateResult.candidatesConsidered === 1 ? '' : 's'}
                {duplicateResult.searchRadiusKm ? ` within ${duplicateResult.searchRadiusKm} km` : ''}
              </span>
            </div>
            {duplicateResult.duplicates.length === 0 ? (
              <p className="mt-3 rounded-lg border border-civic-border bg-civic-surface p-3 text-xs text-civic-text-secondary">
                No likely matches were found in the reports checked. You can continue with your report.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {duplicateResult.duplicates.map((issue) => (
                  <article key={issue.id} className="rounded-lg border border-civic-border bg-civic-surface p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h4 className="text-sm font-semibold text-civic-text-primary">{issue.title}</h4>
                        <p className="mt-1 text-xs text-civic-text-muted">{issue.category} · {issue.address || 'Address unavailable'}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-civic-emerald">
                          {issue.similarityScore}% match
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-xs ${getStatusStyle(issue.status, 'citizenDark')}`}>
                          {getStatusLabel(issue.status)}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-civic-text-secondary">{issue.description}</p>
                    <p className="mt-1 text-xs text-civic-text-muted">{issue.explanation}</p>
                    <Link
                      to={`/issues/${encodeURIComponent(issue.id)}`}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-civic-emerald transition hover:text-civic-emerald-hover"
                    >
                      Inspect existing report <ArrowUpRight size={13} />
                    </Link>
                  </article>
                ))}
              </div>
            )}
            <p className="mt-3 text-[11px] leading-5 text-civic-text-muted">
              Match scores combine semantic similarity and, when coordinates are available, geographic proximity. Similarity is only a suggestion; reports are never merged, blocked, or rejected automatically.
            </p>
          </section>
        )}
      </div>
    </Card>
  )
}

export default IssueAiAssistance

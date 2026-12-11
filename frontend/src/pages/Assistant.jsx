import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Bot,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Textarea from '../components/common/Textarea'
import {
  askCivicAssistant,
  fetchCivicKnowledgeStatus,
} from '../services/knowledgeService'

const SUGGESTED_QUESTIONS = [
  'Which Bengaluru helplines and official portals handle water, electricity, or road issues?',
  'What information should I include in a FixForward issue report?',
  'What should I do if there is an urgent hazard like live wires or severe flooding?',
]

const ANSWER_LABELS = {
  verified_official: 'Verified official source',
  mixed_sources: 'Official and general sources',
  general_unverified: 'General, unverified guidance',
  general_civic_guidance: 'FixForward Assistant · Guardrailed',
  no_information: 'No verified answer found',
}

function CitationList({ citations }) {
  if (!citations?.length) return null

  return (
    <div className="mt-4 border-t border-civic-border pt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-civic-text-muted">Official Resources & Sources</p>
      <ul className="mt-2 space-y-2">
        {citations.map((citation) => (
          <li key={`${citation.chunkId}:${citation.pageNumber ?? 'text'}`} className="text-sm">
            <a
              href={citation.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1 font-medium text-civic-emerald underline decoration-civic-emerald/40 underline-offset-2 hover:text-civic-emerald-hover"
            >
              <span className="truncate">{citation.title}</span>
              <ExternalLink size={13} className="shrink-0" />
            </a>
            <span className="ml-1 text-xs text-civic-text-muted">
              {citation.label || (citation.pageNumber ? `Page ${citation.pageNumber}` : 'Official portal')}
              {citation.authority === 'verified_official' ? ' · official link' : ' · unverified'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Assistant() {
  const [knowledgeStatus, setKnowledgeStatus] = useState(null)
  const [statusError, setStatusError] = useState('')
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [pendingQuestion, setPendingQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const endOfMessagesRef = useRef(null)

  useEffect(() => {
    let active = true
    fetchCivicKnowledgeStatus()
      .then((response) => {
        if (active) setKnowledgeStatus(response?.data || null)
      })
      .catch((requestError) => {
        if (active) setStatusError(requestError.message || 'Assistant status is unavailable.')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, pendingQuestion])

  const submitQuestion = async (value) => {
    const submittedQuestion = value.trim()
    if (!submittedQuestion || loading) return

    setError('')
    setLoading(true)
    setPendingQuestion(submittedQuestion)
    const history = messages.map(({ role, content }) => ({ role, content }))
    try {
      const response = await askCivicAssistant({
        question: submittedQuestion,
        messages: history.slice(-6),
      })
      const answer = response?.data
      if (typeof answer?.answer !== 'string' || !Array.isArray(answer.citations)) {
        throw new Error('The assistant response was incomplete.')
      }
      setMessages((current) => [
        ...current,
        { role: 'user', content: submittedQuestion },
        {
          role: 'assistant',
          content: answer.answer,
          answerType: answer.answerType,
          citations: answer.citations,
        },
      ])
      setQuestion('')
    } catch (requestError) {
      setQuestion(submittedQuestion)
      setError(requestError.message || 'Unable to get an answer right now.')
    } finally {
      setPendingQuestion('')
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto min-h-full max-w-6xl px-4 py-8 text-civic-text-primary sm:px-6 sm:py-12">
      <PageHeader
        eyebrow="Civic Knowledge Base"
        title="Civic Knowledge Assistant"
        description="Ask Gemini for Bengaluru civic guidance, including verified official contact details."
        theme="citizenDark"
      />

      <div className="mt-8 grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="border-t border-civic-border pt-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0" aria-label="Civic assistant guidance">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-civic-lime">Useful starting points</p>
          <nav className="mt-4 space-y-1" aria-label="Suggested questions">
            {SUGGESTED_QUESTIONS.map((suggestion, index) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setQuestion(suggestion)
                  document.getElementById('civic-question')?.focus()
                }}
                className="group flex w-full items-start gap-3 border-b border-civic-border py-3 text-left text-sm leading-5 text-civic-text-secondary transition hover:text-civic-text-primary"
              >
                <span className="mt-0.5 font-mono text-[11px] text-civic-emerald">0{index + 1}</span>
                <span>{suggestion}</span>
              </button>
            ))}
          </nav>
          <p className="mt-5 text-xs leading-5 text-civic-text-muted">
            Guidance uses Gemini and a verified Bengaluru civic directory. For emergencies, call 112. Confirm time-sensitive guidance with the relevant authority.
          </p>
        </aside>

        <Card variant="citizenDark" className="overflow-hidden border-civic-border-strong shadow-civic-card">
        <div className="flex flex-col gap-4 border-b border-civic-border p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-civic-emerald/30 bg-civic-emerald/10 text-civic-emerald shadow-civic-card">
              <Bot size={23} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-civic-text-primary">Ask FixForward</h2>
                <span className="border-l border-civic-border pl-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-civic-emerald">
                  Bengaluru guidance
                </span>
              </div>
              <p className="mt-0.5 text-xs text-civic-text-muted">
                Gemini-powered answers with verified Bengaluru civic service links; not a live web search.
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <Button
              variant="outlineDark"
              size="sm"
              onClick={() => {
                setMessages([])
                setError('')
              }}
              disabled={loading}
            >
              <RotateCcw size={14} /> New conversation
            </Button>
          )}
        </div>

        <div
          aria-live="polite"
          aria-label="Assistant conversation"
          className="max-h-[58vh] min-h-[320px] space-y-5 overflow-y-auto bg-civic-bg/40 px-4 py-6 sm:px-7"
        >
          {messages.length === 0 && !pendingQuestion ? (
            <div className="mx-auto max-w-xl py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-civic-border-strong bg-civic-surface-raised text-civic-emerald shadow-civic-card">
                <Sparkles size={25} />
              </div>
              <h3 className="mt-4 text-lg font-bold text-civic-text-primary">Start with a civic question</h3>
              <p className="mt-1 text-sm leading-6 text-civic-text-secondary">
                Relevant verified Bengaluru service contacts are shown when applicable.
              </p>
              {knowledgeStatus && !knowledgeStatus.providerConfigured && (
                <p className="mx-auto mt-3 max-w-md rounded-xl border border-state-warning/30 bg-state-warning/10 px-3 py-2 text-xs text-amber-200">
                  Assistant AI provider credentials are not configured on the backend yet.
                </p>
              )}
              {knowledgeStatus && knowledgeStatus.providerConfigured && (
                <p className="mx-auto mt-3 max-w-md rounded-xl border border-civic-emerald/25 bg-civic-emerald/10 px-3 py-2 text-xs text-civic-text-secondary">
                  Powered by Gemini with verified Bengaluru civic helplines (BBMP 1533, BESCOM 1912, BWSSB 1916, iPGRS 1902, Emergency 112).
                </p>
              )}
              {statusError && (
                <p className="mx-auto mt-3 max-w-md rounded-xl border border-state-warning/30 bg-state-warning/10 px-3 py-2 text-xs text-amber-200">
                  Assistant availability could not be checked. You can still try a question.
                </p>
              )}
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex items-start gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  message.role === 'user' ? 'border border-civic-border bg-civic-surface-raised text-civic-text-secondary' : 'border border-civic-emerald/25 bg-civic-emerald/10 text-civic-emerald'
                }`}>
                  {message.role === 'user' ? <UserRound size={16} /> : <Bot size={17} />}
                </div>
                <div className={`max-w-[88%] rounded-2xl p-4 sm:max-w-[80%] ${
                  message.role === 'user'
                    ? 'rounded-tr-sm bg-civic-emerald text-civic-on-accent'
                    : 'rounded-tl-sm border border-civic-border bg-civic-surface-raised text-civic-text-secondary shadow-civic-card'
                }`}>
                  {message.role === 'assistant' && (
                    <p className="mb-2 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-civic-emerald">
                      {message.answerType === 'verified_official' ? <ShieldCheck size={12} /> : <BookOpen size={12} />}
                      {ANSWER_LABELS[message.answerType] || 'Civic Assistant'}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap text-sm leading-6">{message.content || message.answer}</p>
                  {message.role === 'assistant' && <CitationList citations={message.citations} />}
                </div>
              </div>
            ))
          )}

          {pendingQuestion && (
            <>
              <div className="flex flex-row-reverse items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-civic-border bg-civic-surface-raised text-civic-text-secondary">
                  <UserRound size={16} />
                </div>
                <p className="max-w-[80%] rounded-2xl rounded-tr-sm bg-civic-emerald p-4 text-sm leading-6 text-civic-on-accent">
                  {pendingQuestion}
                </p>
              </div>
              <div className="flex items-center gap-3 text-sm text-civic-text-muted">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-civic-emerald/25 bg-civic-emerald/10 text-civic-emerald"><Bot size={17} /></div>
                <span className="flex items-center gap-2"><LoaderCircle size={15} className="animate-spin" /> Preparing civic guidance…</span>
              </div>
            </>
          )}
          <div ref={endOfMessagesRef} />
        </div>

        {error && (
          <div role="alert" className="mx-4 mt-4 flex items-start gap-2 rounded-xl border border-state-error/25 bg-state-error/10 p-3 text-sm text-red-200 sm:mx-7">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form
          className="border-t border-civic-border bg-civic-surface p-4 sm:p-5"
          onSubmit={(event) => {
            event.preventDefault()
            submitQuestion(question)
          }}
        >
          <label htmlFor="civic-question" className="sr-only">Ask a civic question</label>
          <div className="flex items-end gap-2 rounded-civic-card border border-civic-border-strong bg-civic-surface-raised p-2 shadow-civic-card focus-within:border-civic-emerald focus-within:ring-2 focus-within:ring-focus-ring/40">
            <Textarea
              id="civic-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  submitQuestion(question)
                }
              }}
              placeholder="Ask about civic services or reporting…"
              rows={2}
              maxLength={1200}
              disabled={loading}
              className="max-h-36 min-h-12 flex-1 resize-y border-0 bg-transparent px-2 py-2 focus-visible:ring-0"
            />
            <Button
              type="submit"
              size="sm"
              variant="limeDark"
              className="mb-0.5 h-10 w-10 shrink-0 rounded-xl !px-0"
              aria-label="Send question"
              disabled={loading || question.trim().length < 5}
            >
              {loading ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowUp size={18} />}
            </Button>
          </div>
          <p className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-civic-text-muted">
            <span className="inline-flex items-center gap-1"><CheckCircle2 size={12} /> Answers are limited to retrieved sources; verify urgent matters with official services.</span>
            <span>{question.length}/1,200</span>
          </p>
        </form>
      </Card>
      </div>
    </div>
  )
}

export default Assistant

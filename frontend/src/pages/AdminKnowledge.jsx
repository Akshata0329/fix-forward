import { useEffect, useState } from 'react'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  LoaderCircle,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Button from '../components/common/Button'
import {
  deleteCivicKnowledgeDocument,
  ingestCivicKnowledgeDocument,
  listCivicKnowledgeDocuments,
} from '../services/knowledgeService'

function AdminKnowledge() {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    listCivicKnowledgeDocuments()
      .then((response) => {
        if (!Array.isArray(response?.data?.documents)) {
          throw new Error('The knowledge document response was incomplete.')
        }
        if (active) setDocuments(response.data.documents)
      })
      .catch((error) => {
        if (active) {
          setDocuments([])
          setListError(error.message || 'Unable to load knowledge documents.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const submitDocument = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    setFormError('')
    setListError('')
    setNotice('')
    setSubmitting(true)
    const formData = new FormData(event.currentTarget)
    try {
      const response = await ingestCivicKnowledgeDocument(formData)
      if (!response?.data?.document?.id) {
        throw new Error('The server did not confirm document ingestion.')
      }
      form.reset()
      setNotice('Document added to the civic knowledge base.')
      setLoading(true)
      setReloadKey((key) => key + 1)
    } catch (error) {
      setFormError(error.message || 'Unable to ingest this document.')
    } finally {
      setSubmitting(false)
    }
  }

  const removeDocument = async (document) => {
    if (!window.confirm(`Delete "${document.title}" from the civic knowledge base?`)) return
    setDeletingId(document.id)
    setListError('')
    try {
      await deleteCivicKnowledgeDocument(document.id)
      setDocuments((current) => current.filter((entry) => entry.id !== document.id))
      setNotice('Document and its searchable civic content were deleted.')
    } catch (error) {
      setListError(error.message || 'Unable to delete this document.')
    } finally {
      setDeletingId('')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        theme="admin"
        eyebrow="Civic knowledge"
        title="Knowledge Library"
        description="Manage the public documents the Civic Assistant can retrieve and cite. Documents are never fetched from their source URL."
      />

      <section className="border-t border-admin-border pt-5">
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-admin-border bg-admin-surface-raised text-admin-emerald">
            <Upload size={19} />
          </div>
          <div>
            <h2 className="font-semibold text-admin-text-primary">Add a civic document</h2>
            <p className="mt-1 text-sm leading-6 text-admin-text-muted">
              Upload a selectable-text PDF, UTF-8 .txt, or Markdown file (10 MB max). The source URL is citation metadata only.
            </p>
          </div>
        </div>

        <form onSubmit={submitDocument} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-admin-text-secondary">
              Document title
              <input
                name="title"
                required
                minLength={3}
                maxLength={200}
                className="mt-1.5 w-full rounded-lg border border-admin-border-strong bg-admin-surface-alt px-3 py-2.5 text-sm text-admin-text-primary placeholder:text-admin-text-muted outline-none focus:border-admin-emerald focus:ring-2 focus:ring-focus-ring/40"
                placeholder="Municipal waste collection guide"
              />
            </label>
            <label className="text-xs font-medium text-admin-text-secondary">
              Source URL
              <input
                name="sourceUrl"
                type="url"
                required
                maxLength={2048}
                className="mt-1.5 w-full rounded-lg border border-admin-border-strong bg-admin-surface-alt px-3 py-2.5 text-sm text-admin-text-primary placeholder:text-admin-text-muted outline-none focus:border-admin-emerald focus:ring-2 focus:ring-focus-ring/40"
                placeholder="https://municipality.example/guidance"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-admin-text-secondary">
            Document file
            <input
              name="document"
              type="file"
              required
              accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
              className="mt-1.5 block w-full rounded-lg border border-admin-border-strong bg-admin-surface-alt text-sm text-admin-text-secondary file:mr-3 file:border-0 file:bg-admin-surface-raised file:px-3 file:py-2.5 file:text-xs file:font-semibold file:text-admin-text-primary"
            />
          </label>

          <div className="space-y-3 border-y border-admin-border py-4">
            <label className="flex items-start gap-2.5 text-sm text-admin-text-secondary">
              <input name="publishToCitizens" type="checkbox" value="true" required className="mt-0.5 accent-admin-emerald" />
              <span>
                I confirm this document is appropriate to share as public civic guidance.
                <span className="mt-0.5 block text-xs text-admin-text-muted">The assistant may use its contents to answer citizen questions.</span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-sm text-admin-text-secondary">
              <input name="verifiedOfficial" type="checkbox" value="true" className="mt-0.5 accent-admin-emerald" />
              <span>
                I have verified that the source is an official municipal publication.
                <span className="mt-0.5 block text-xs text-admin-text-muted">Leave unchecked for general or unverified material. This attestation is stored with the document.</span>
              </span>
            </label>
          </div>

          {formError && (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
              <AlertCircle size={16} className="mt-0.5 shrink-0" /> {formError}
            </p>
          )}
          {notice && <p role="status" className="flex items-center gap-2 text-sm text-admin-emerald"><CheckCircle2 size={16} />{notice}</p>}

          <Button type="submit" variant="adminPrimary" disabled={submitting}>
            {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <Upload size={16} />}
            {submitting ? 'Processing and indexing…' : 'Add to knowledge base'}
          </Button>
        </form>
      </section>

      <section className="border-t border-admin-border pt-5">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-admin-text-primary">
            <BookOpen size={18} className="text-admin-emerald" />
            <h2 className="font-semibold">Indexed documents</h2>
            {!loading && <span className="border-l border-admin-border pl-2 text-xs tabular-nums text-admin-text-muted">{documents.length}</span>}
          </div>
          <p className="hidden text-xs text-admin-text-muted sm:block">Documents and vectors are stored separately.</p>
        </div>

        {listError && (
          <p role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {listError}
          </p>
        )}
        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-admin-text-muted"><LoaderCircle size={16} className="animate-spin" /> Loading documents…</div>
        ) : documents.length === 0 && !listError ? (
          <div className="border-y border-dashed border-admin-border px-4 py-10 text-center">
            <FileText size={22} className="mx-auto text-admin-text-muted" />
            <p className="mt-3 text-sm font-medium text-admin-text-secondary">No documents indexed</p>
            <p className="mt-1 text-xs text-admin-text-muted">The assistant will not produce civic guidance until an administrator adds documents.</p>
          </div>
        ) : (
          <ul className="divide-y divide-admin-border">
            {documents.map((document) => (
              <li key={document.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-admin-text-primary">{document.title}</h3>
                    <span className={`inline-flex items-center gap-1 border-l pl-2 text-[10px] font-semibold uppercase tracking-wide ${
                      document.authority === 'verified_official'
                        ? 'border-admin-emerald/40 text-admin-emerald'
                        : 'border-state-warning/40 text-amber-300'
                    }`}>
                      {document.authority === 'verified_official' && <ShieldCheck size={11} />}
                      {document.authority === 'verified_official' ? 'Verified official' : 'Unverified'}
                    </span>
                    {document.publiclyApproved && (
                      <span className="border-l border-state-info/40 pl-2 text-[10px] font-semibold uppercase tracking-wide text-state-info">
                        Public
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-admin-text-muted">
                    <span>{document.fileType?.toUpperCase()} · {document.chunkCount} chunks</span>
                    {document.pageCount > 0 && <span>{document.pageCount} pages</span>}
                    <span>Added by {document.uploadedBy?.name || 'Administrator'}</span>
                    {document.createdAt && <span>{new Date(document.createdAt).toLocaleDateString()}</span>}
                  </div>
                  <a
                    href={document.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs text-admin-emerald hover:text-admin-lime"
                  >
                    <span className="truncate">{document.sourceUrl}</span><ExternalLink size={12} className="shrink-0" />
                  </a>
                </div>
                <Button
                  type="button"
                  variant="adminOutline"
                  size="sm"
                  className="self-start text-red-300 hover:text-red-200 sm:self-center"
                  disabled={deletingId === document.id}
                  onClick={() => removeDocument(document)}
                >
                  {deletingId === document.id ? <LoaderCircle size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default AdminKnowledge

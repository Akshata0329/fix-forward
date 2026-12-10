import { useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import IssueCard from '../issues/IssueCard'
import Button from '../common/Button'
import Card from '../common/Card'
import { fetchIssues } from '../../services/issueService'

function RecentIssues() {
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    fetchIssues({ page: 1, limit: 3 })
      .then((response) => {
        if (cancelled) return
        const reports = response?.data?.issues
        if (!Array.isArray(reports)) {
          throw new Error('The issue service returned an unexpected response.')
        }
        setIssues(reports)
      })
      .catch((requestError) => {
        if (!cancelled) {
          setIssues([])
          setError(requestError.message || 'Unable to load recent community reports.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  return (
    <section className="border-y border-civic-border bg-civic-surface py-20" id="issues">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-12 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <span className="text-sm font-semibold uppercase tracking-wider text-civic-emerald">
              Community updates
            </span>

            <h2 className="mt-3 text-4xl font-bold tracking-tight text-civic-text-primary">
              Recent Community Issues
            </h2>

            <p className="mt-3 text-civic-text-secondary">
              Recent reports from the public issue directory.
            </p>
          </div>

          <Link
            to="/issues"
            className="inline-flex items-center gap-2 self-start font-semibold text-civic-emerald transition-all hover:gap-3 md:self-auto"
          >
            View All Issues
            <ArrowRight size={18} />
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-3" aria-busy="true" aria-label="Loading recent reports">
            {[1, 2, 3].map((item) => (
              <div key={item} className="animate-pulse overflow-hidden rounded-civic-card border border-civic-border bg-civic-surface-raised">
                <div className="h-36 bg-civic-surface-overlay" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-24 rounded bg-civic-surface-overlay" />
                  <div className="h-5 w-3/4 rounded bg-civic-surface-overlay" />
                  <div className="h-12 rounded bg-civic-surface-overlay" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <Card variant="citizenDark" className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
            <AlertCircle className="shrink-0 text-state-error" size={22} />
            <div className="flex-1">
              <h3 className="font-semibold text-civic-text-primary">Recent reports are unavailable</h3>
              <p className="mt-1 text-sm text-civic-text-secondary">{error}</p>
            </div>
            <Button
              variant="outlineDark"
              size="sm"
              onClick={() => {
                setLoading(true)
                setError('')
                setReloadKey((key) => key + 1)
              }}
            >
              <RefreshCw size={15} />
              Retry
            </Button>
          </Card>
        ) : issues.length === 0 ? (
          <Card variant="citizenDark" className="p-8 text-center">
            <p className="font-semibold text-civic-text-primary">No public reports yet</p>
            <p className="mt-2 text-sm text-civic-text-muted">
              When citizens submit reports, the latest ones will appear here.
            </p>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {issues.map((issue) => <IssueCard key={issue.id} issue={issue} />)}
          </div>
        )}
      </div>
    </section>
  )
}

export default RecentIssues

import { useEffect, useState } from 'react'
import { Award, FileText, ThumbsUp, CheckCircle2, AlertCircle, RefreshCw, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import IssueCard from '../components/issues/IssueCard'
import { fetchMyDashboardIssues } from '../services/issueService'
import { getStatusLabel, getStatusStyle } from '../utils/issueMeta'
import { useAuth } from '../hooks/useAuth'

function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState({
    reported: [],
    supported: [],
    summary: { reportedCount: 0, supportedCount: 0, resolvedCount: 0 },
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.resolve()
      .then(() => {
        if (cancelled) return null
        setLoading(true)
        setError('')
        return fetchMyDashboardIssues()
      })
      .then((response) => {
        if (cancelled || !response) return
        setData(
          response?.data || {
            reported: [],
            supported: [],
            summary: { reportedCount: 0, supportedCount: 0, resolvedCount: 0 },
          },
        )
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load dashboard activity.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const loadDashboard = () => setReloadKey((k) => k + 1)

  const summaryCards = [
    {
      label: 'My Reports',
      value: String(data.summary.reportedCount),
      icon: FileText,
      tone: 'bg-emerald-400/10 text-civic-emerald',
    },
    {
      label: 'Issues Supported',
      value: String(data.summary.supportedCount),
      icon: ThumbsUp,
      tone: 'bg-lime-300/10 text-civic-lime',
    },
    {
      label: 'Resolved Reports',
      value: String(data.summary.resolvedCount),
      icon: CheckCircle2,
      tone: 'bg-emerald-400/10 text-state-success',
    },
    {
      label: 'Community Impact Score',
      value: String(user?.impactScore ?? 0),
      icon: Award,
      tone: 'bg-sky-300/10 text-state-info',
    },
  ]

  const recentActivity = data.reported
    .flatMap((issue) =>
      (issue.statusHistory || []).map((entry) => ({
        issueId: issue.id,
        title: issue.title,
        status: entry.status,
        note: entry.note,
        changedAt: entry.changedAt,
      })),
    )
    .sort((a, b) => new Date(b.changedAt) - new Date(a.changedAt))
    .slice(0, 6)

  return (
    <div className="mx-auto min-h-full max-w-7xl bg-civic-bg px-4 py-10 text-civic-text-primary sm:px-6 sm:py-12">
      <PageHeader
        eyebrow="Citizen Workspace"
        title={user ? `Welcome, ${user.name}` : 'Citizen Dashboard'}
        description="Track your submitted reports, community support activity, and status updates."
        theme="citizenDark"
        actions={<Button to="/report" variant="primaryDark">Submit New Report</Button>}
      />

      {loading ? (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Loading dashboard summary">
          {[1, 2, 3, 4].map((idx) => (
            <Card key={idx} variant="citizenDark" className="animate-pulse p-5">
              <div className="h-10 w-10 rounded-xl bg-civic-surface-overlay" />
              <div className="mt-4 h-7 w-16 rounded bg-civic-surface-overlay" />
              <div className="mt-2 h-4 w-32 rounded bg-civic-surface-raised" />
            </Card>
          ))}
        </div>
      ) : !error && (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summaryCards.map((item) => {
            const Icon = item.icon
            return (
              <Card key={item.label} variant="citizenDark" className="group p-5 transition duration-200 hover:-translate-y-0.5 hover:border-civic-border-strong hover:shadow-civic-raised">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}>
                  <Icon size={20} />
                </div>
                <p className="mt-4 text-2xl font-bold tabular-nums text-civic-text-primary">{item.value}</p>
                <p className="mt-1 text-sm font-medium text-civic-text-muted">{item.label}</p>
              </Card>
            )
          })}
        </div>
      )}

      {loading && (
        <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading your issues and activity">
          {[1, 2].map((section) => (
            <section key={section}>
              <div className="mb-4 h-6 w-48 rounded bg-civic-surface-raised" />
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((item) => (
                  <Card key={item} variant="citizenDark" className="h-52">
                    <div className="h-full rounded-civic-card bg-civic-surface-raised/60" />
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {!loading && error && (
        <Card variant="citizenDark" className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-state-error/10 text-state-error">
            <AlertCircle size={24} />
          </div>
          <h2 className="text-lg font-bold text-civic-text-primary">Unable to Load Your Dashboard</h2>
          <p className="mt-2 text-sm text-civic-text-secondary">{error}</p>
          <div className="mt-5">
            <Button variant="outlineDark" size="sm" onClick={loadDashboard}>
              <RefreshCw size={15} />
              Retry
            </Button>
          </div>
        </Card>
      )}

      {!loading && !error && (
        <div className="space-y-10">
          {/* My Reported Issues */}
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-civic-text-primary">My Reported Issues</h2>
              <Link to="/report" className="text-sm font-semibold text-civic-emerald transition hover:text-civic-emerald-hover hover:underline">
                + Report New
              </Link>
            </div>

            {data.reported.length === 0 ? (
              <Card variant="citizenDark" className="p-8 text-center">
                <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-civic-surface-raised text-civic-emerald">
                  <FileText size={20} />
                </div>
                <h3 className="font-semibold text-civic-text-primary">Your first report starts here</h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-civic-text-muted">
                  You have not reported any civic issues yet.
                </p>
                <div className="mt-4">
                  <Button to="/report" variant="primaryDark" size="sm">Report Your First Issue</Button>
                </div>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.reported.map((issue) => (
                  <IssueCard key={issue.id} issue={issue} />
                ))}
              </div>
            )}
          </section>

          {/* Supported Issues */}
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-civic-text-primary">Issues I Support</h2>
              <Link to="/issues" className="text-sm font-semibold text-civic-emerald transition hover:text-civic-emerald-hover hover:underline">
                Explore All
              </Link>
            </div>

            {data.supported.length === 0 ? (
              <Card variant="citizenDark" className="p-8 text-center">
                <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-civic-surface-raised text-civic-lime">
                  <ThumbsUp size={19} />
                </div>
                <h3 className="font-semibold text-civic-text-primary">Support issues in your community</h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-civic-text-muted">
                  You haven&apos;t upvoted any community reports yet. Explore nearby issues to add your support.
                </p>
                <div className="mt-4">
                  <Button to="/issues" variant="outlineDark" size="sm">Browse Community Issues</Button>
                </div>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.supported.map((issue) => (
                  <IssueCard key={issue.id} issue={issue} />
                ))}
              </div>
            )}
          </section>

          {/* Recent Activity */}
          <section>
            <div className="mb-5 flex items-center gap-2">
              <Clock size={18} className="text-civic-emerald" />
              <h2 className="text-xl font-bold text-civic-text-primary">Recent Status Activity</h2>
            </div>

            {recentActivity.length === 0 ? (
              <Card variant="citizenDark" className="p-6 text-sm text-civic-text-muted">
                Status updates on your reports will appear here automatically.
              </Card>
            ) : (
              <Card variant="citizenDark" className="divide-y divide-civic-border">
                {recentActivity.map((item, idx) => (
                  <Link
                    key={`${item.issueId}-${idx}`}
                    to={`/issues/${item.issueId}`}
                    className="flex flex-col justify-between gap-2 p-4 transition hover:bg-civic-surface-raised sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-civic-text-primary">{item.title}</p>
                      {item.note && <p className="mt-0.5 text-xs text-civic-text-muted">{item.note}</p>}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusStyle(item.status, 'citizenDark')}`}>
                        {getStatusLabel(item.status)}
                      </span>
                      <span className="text-xs text-civic-text-muted">
                        {item.changedAt ? new Date(item.changedAt).toLocaleDateString() : ''}
                      </span>
                    </div>
                  </Link>
                ))}
              </Card>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

export default Dashboard

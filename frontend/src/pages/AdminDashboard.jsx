import { useEffect, useState } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileText,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import AdminCityMap from '../components/map/AdminCityMap'
import { fetchAdminOverview } from '../services/adminService'

const KPI_CARDS = [
  { key: 'totalReported', label: 'Total issues', icon: FileText, color: 'text-sky-300 bg-sky-500/10' },
  { key: 'unresolved', label: 'Unresolved', icon: AlertTriangle, color: 'text-amber-300 bg-amber-500/10' },
  { key: 'inProgress', label: 'In progress', icon: Clock3, color: 'text-lime-300 bg-lime-500/10' },
  { key: 'resolved', label: 'Resolved', icon: CheckCircle2, color: 'text-emerald-300 bg-emerald-500/10' },
  { key: 'highPriorityOpen', label: 'High-priority open', icon: AlertCircle, color: 'text-rose-300 bg-rose-500/10' },
]

function formatAction(action) {
  return {
    assignment: 'Assignment updated',
    status_change: 'Issue status changed',
    admin_note: 'Official note posted',
    resolution_update: 'Resolution evidence reviewed',
    resolution_assessment: 'AI evidence assessment generated',
  }[action] || 'Admin action'
}

function AdminDashboard() {
  const [overview, setOverview] = useState(null)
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
        return fetchAdminOverview()
      })
      .then((response) => {
        if (cancelled) return
        if (!response?.data?.kpis || !response?.data?.communityImpact) {
          throw new Error('The admin overview response was incomplete.')
        }
        setOverview(response.data)
      })
      .catch((requestError) => {
        if (!cancelled) {
          setOverview(null)
          setError(requestError.message || 'Unable to load the command center.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const impact = overview?.communityImpact

  return (
    <div className="space-y-7">
      <PageHeader
        theme="admin"
        eyebrow="Municipal operations"
        title="Command Center"
        description="A live overview of reported issues, resolution progress, community outcomes, and city activity."
        actions={
          <Button to="/admin/issues" variant="adminPrimary" size="sm">
            Open triage queue
          </Button>
        }
      />

      {error && (
        <Card variant="admin" className="p-5 flex flex-col sm:flex-row sm:items-center gap-3 border-red-500/40">
          <AlertCircle size={19} className="text-red-400 shrink-0" />
          <p className="text-sm text-red-200 flex-1">{error}</p>
          <Button variant="adminOutline" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
            <RefreshCw size={14} /> Retry
          </Button>
        </Card>
      )}

      <section aria-label="Issue overview" className="border-y border-admin-border">
        <div className="grid grid-cols-2 divide-x divide-y divide-admin-border sm:grid-cols-3 xl:grid-cols-5 xl:divide-y-0">
          {KPI_CARDS.map(({ key, label, icon: Icon, color }) => (
            <div key={key} className="px-4 py-5 sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-admin-text-muted">{label}</p>
                <Icon size={15} className={color.split(' ')[0]} />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-admin-text-primary tabular-nums">
                {loading || error || !overview ? '—' : (overview.kpis[key] ?? 0).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </section>

      {loading ? (
        <Card variant="admin" className="p-8 text-center text-sm text-slate-400">Loading live operational data...</Card>
      ) : overview && overview.kpis.totalReported === 0 ? (
        <Card variant="admin" className="p-5 text-sm text-slate-300">
          No issues have been reported yet. Command center metrics will populate from real reports.
        </Card>
      ) : null}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.45fr)]">
        <section className="border-t border-admin-border pt-5">
          <div className="flex items-center gap-2 font-semibold text-admin-text-primary">
            <ShieldCheck size={17} className="text-admin-emerald" />
            Community impact
          </div>
          {loading ? (
            <p className="mt-5 text-sm text-slate-400">Loading impact metrics...</p>
          ) : impact ? (
            impact.hasData ? (
              <>
                <div className="mt-5 flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-8">
                  <p className="text-6xl font-bold tracking-[-0.04em] text-admin-emerald tabular-nums">
                    {impact.score}<span className="text-xl text-admin-text-muted">/100</span>
                  </p>
                  <p className="text-sm text-slate-300 pb-1">
                    Based on {impact.metrics.totalIssues.toLocaleString()} recorded issues; reporting volume is not a penalty.
                  </p>
                </div>
                <p className="text-xs text-slate-400 mt-3">{impact.formula}</p>
                <div className="mt-6 grid grid-cols-2 border-y border-admin-border lg:grid-cols-4 lg:divide-x lg:divide-admin-border">
                  {[
                    ['Resolution rate', impact.breakdown.resolutionRateScore, '/45'],
                    ['Resolution speed', impact.breakdown.resolutionSpeedScore, '/25'],
                    ['Reopened control', impact.breakdown.recurringControlScore, '/15'],
                    ['Priority backlog', impact.breakdown.highPriorityControlScore, '/15'],
                  ].map(([label, value, max]) => (
                    <div key={label} className="border-b border-admin-border px-3 py-4 first:pl-0 lg:border-b-0 lg:px-5">
                      <p className="text-xs text-admin-text-muted">{label}</p>
                      <p className="mt-1 text-lg font-semibold text-admin-text-primary tabular-nums">{value}<span className="text-xs text-admin-text-muted">{max}</span></p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-5 text-sm text-slate-400">Impact scoring will be available when outcome data exists.</p>
            )
          ) : (
            <p className="mt-5 text-sm text-slate-400">Impact data is unavailable.</p>
          )}
        </section>

        <section className="border-t border-admin-border pt-5">
          <div className="flex items-center gap-2 font-semibold text-admin-text-primary">
            <Activity size={17} className="text-admin-emerald" />
            Recent admin activity
          </div>
          {loading ? (
            <p className="mt-5 text-sm text-slate-400">Loading activity...</p>
          ) : overview?.recentActivity?.length ? (
            <ol className="mt-4 space-y-4">
              {overview.recentActivity.map((entry) => (
                <li key={entry.id} className="border-l-2 border-emerald-500/50 pl-3">
                  <p className="text-sm font-medium text-slate-100">{formatAction(entry.action)}</p>
                  <p className="text-xs text-slate-300 mt-0.5">{entry.summary}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {entry.actor?.name || 'Administrator'}
                    {entry.issue?.title ? ` · ${entry.issue.title}` : ''}
                    {entry.createdAt ? ` · ${new Date(entry.createdAt).toLocaleString()}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-5 text-sm text-slate-400">No admin activity has been recorded yet.</p>
          )}
          <Button to="/admin/issues" variant="adminOutline" size="sm" className="mt-5">
            View issue queue
          </Button>
        </section>
      </div>

      <AdminCityMap />
    </div>
  )
}

export default AdminDashboard

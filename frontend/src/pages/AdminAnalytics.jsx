import { useEffect, useState } from 'react'
import { AlertCircle, BarChart3, RefreshCw } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import { fetchAdminAnalytics } from '../services/adminService'
import { getStatusLabel } from '../utils/issueMeta'

function BarRows({ rows, labelKey, valueKey = 'count', formatter = (value) => value.toLocaleString() }) {
  const maximum = Math.max(0, ...rows.map((row) => row[valueKey] || 0))
  if (maximum === 0) {
    return <p className="text-sm text-slate-400 py-4">No aggregate data for this period.</p>
  }

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const value = row[valueKey] || 0
        return (
          <div key={row[labelKey]}>
            <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
              <span className="text-slate-300">{labelKey === 'status' ? getStatusLabel(row[labelKey]) : row[labelKey]}</span>
              <span className="text-slate-100 tabular-nums">{formatter(value)}</span>
            </div>
            <div className="h-2 rounded-full bg-[#091426] overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.max(2, (value / maximum) * 100)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function AdminAnalytics() {
  const [dateDraft, setDateDraft] = useState({ startDate: '', endDate: '' })
  const [dateFilter, setDateFilter] = useState({ startDate: '', endDate: '' })
  const [analytics, setAnalytics] = useState(null)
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
        return fetchAdminAnalytics(dateFilter)
      })
      .then((response) => {
        if (cancelled) return
        if (!response?.data?.summary || !Array.isArray(response.data.byCategory)) {
          throw new Error('The analytics response was incomplete.')
        }
        setAnalytics(response.data)
      })
      .catch((requestError) => {
        if (!cancelled) {
          setAnalytics(null)
          setError(requestError.message || 'Unable to load issue analytics.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [dateFilter, reloadKey])

  const applyDates = (event) => {
    event.preventDefault()
    setDateFilter(dateDraft)
  }
  const hasData = Boolean(analytics?.summary?.totalIssues)

  return (
    <div className="space-y-6">
      <PageHeader
        theme="admin"
        eyebrow="Performance intelligence"
        title="Issue Analytics"
        description="Database-backed trends for issue mix, service outcomes, resolution times, and neighbourhood activity."
        actions={
          <Button variant="adminOutline" size="sm" onClick={() => setReloadKey((key) => key + 1)} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </Button>
        }
      />

      <section className="border-y border-admin-border py-4">
        <form onSubmit={applyDates} className="flex flex-col sm:flex-row sm:items-end gap-3">
          <label className="flex-1 text-xs text-slate-400">
            From
            <input
              type="date"
              value={dateDraft.startDate}
              max={dateDraft.endDate || undefined}
              onChange={(event) => setDateDraft((current) => ({ ...current, startDate: event.target.value }))}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
            />
          </label>
          <label className="flex-1 text-xs text-slate-400">
            To
            <input
              type="date"
              value={dateDraft.endDate}
              min={dateDraft.startDate || undefined}
              onChange={(event) => setDateDraft((current) => ({ ...current, endDate: event.target.value }))}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-[#060d1a] border border-[#1e3352] text-sm text-slate-100"
            />
          </label>
          <Button type="submit" variant="adminPrimary" size="sm">Apply date range</Button>
        </form>
        {analytics?.dateRange && (
          <p className="text-xs text-slate-500 mt-3">
            {analytics.dateRange.startDate
              ? `From ${new Date(analytics.dateRange.startDate).toLocaleDateString()}`
              : 'All available history'}
            {analytics.dateRange.endDate
              ? ` through ${new Date(analytics.dateRange.endDate).toLocaleDateString()}`
              : ''}
          </p>
        )}
      </section>

      {error && (
        <Card variant="admin" className="p-5 flex flex-col sm:flex-row sm:items-center gap-3 border-red-500/40">
          <AlertCircle size={18} className="text-red-400 shrink-0" />
          <p className="text-sm text-red-200 flex-1">{error}</p>
          <Button variant="adminOutline" size="sm" onClick={() => setReloadKey((key) => key + 1)}>Retry</Button>
        </Card>
      )}

      {loading ? (
        <Card variant="admin" className="p-10 text-center text-sm text-slate-400">Loading MongoDB analytics...</Card>
      ) : analytics ? (
        <>
          {!hasData && (
            <Card variant="admin" className="p-5 text-sm text-slate-300">
              No issue records exist in this date range. Charts and rates are empty rather than estimated.
            </Card>
          )}

          <section aria-label="Resolution summary" className="grid grid-cols-2 border-y border-admin-border sm:grid-cols-4">
            {[
              ['Total issues', analytics.summary.totalIssues.toLocaleString()],
              ['Resolved', analytics.summary.resolvedIssues.toLocaleString()],
              ['Resolution rate', `${analytics.summary.resolutionRate.toFixed(1)}%`],
              [
                'Average resolution time',
                analytics.summary.avgResolutionHours === null
                  ? '—'
                  : `${analytics.summary.avgResolutionHours.toFixed(1)} h`,
              ],
            ].map(([label, value]) => (
              <div key={label} className="border-r border-b border-admin-border px-4 py-5 last:border-r-0 sm:border-b-0">
                <p className="text-[11px] uppercase tracking-[0.12em] text-admin-text-muted">{label}</p>
                <p className="mt-2 text-3xl font-bold text-admin-text-primary tabular-nums">{value}</p>
              </div>
            ))}
          </section>

          <section className="grid lg:grid-cols-2 gap-5">
            <Card variant="admin" className="p-5 sm:p-6">
              <div className="flex items-center gap-2 text-white font-semibold mb-5">
                <BarChart3 size={17} className="text-emerald-400" /> Category distribution
              </div>
              <BarRows rows={analytics.byCategory} labelKey="category" />
            </Card>
            <Card variant="admin" className="p-5 sm:p-6">
              <div className="flex items-center gap-2 text-white font-semibold mb-5">
                <BarChart3 size={17} className="text-emerald-400" /> Status distribution
              </div>
              <BarRows rows={analytics.byStatus} labelKey="status" />
            </Card>
          </section>

          <Card variant="admin" className="p-5 sm:p-6">
            <h2 className="text-white font-semibold mb-5">Monthly issue trends</h2>
            {analytics.monthlyTrends.length === 0 ? (
              <p className="text-sm text-slate-400 py-3">No monthly issue records for this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 border-b border-[#1e3352]">
                      <th className="py-2 font-medium">Month</th>
                      <th className="py-2 font-medium text-right">Reported</th>
                      <th className="py-2 font-medium text-right">Currently resolved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.monthlyTrends.map((row) => (
                      <tr key={row.month} className="border-b border-[#1e3352]/70 last:border-0">
                        <td className="py-3 text-slate-200">{row.label}</td>
                        <td className="py-3 text-right text-slate-300 tabular-nums">{row.reported}</td>
                        <td className="py-3 text-right text-emerald-300 tabular-nums">{row.resolved}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card variant="admin" className="p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="text-white font-semibold">Neighbourhood outcomes</h2>
              <p className="text-xs text-slate-400 mt-1">Volume is shown for context; neighbourhoods are not scored or penalized by report count.</p>
            </div>
            {analytics.neighbourhoodDistribution.length === 0 ? (
              <p className="text-sm text-slate-400 py-3">No neighbourhood-level data for this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 border-b border-[#1e3352]">
                      <th className="py-2 font-medium">Neighbourhood</th>
                      <th className="py-2 font-medium text-right">Reports</th>
                      <th className="py-2 font-medium text-right">Resolved</th>
                      <th className="py-2 font-medium text-right">Resolution rate</th>
                      <th className="py-2 font-medium text-right">Avg. hours to resolve</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.neighbourhoodDistribution.map((row) => (
                      <tr key={row.neighbourhood} className="border-b border-[#1e3352]/70 last:border-0">
                        <td className="py-3 text-slate-200">{row.neighbourhood}</td>
                        <td className="py-3 text-right text-slate-300 tabular-nums">{row.total}</td>
                        <td className="py-3 text-right text-slate-300 tabular-nums">{row.resolved}</td>
                        <td className="py-3 text-right text-emerald-300 tabular-nums">{row.resolutionRate.toFixed(1)}%</td>
                        <td className="py-3 text-right text-slate-300 tabular-nums">
                          {row.avgResolutionHours === null ? '—' : row.avgResolutionHours.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : !error ? (
        <Card variant="admin" className="p-8 text-center text-sm text-slate-400">Analytics response was empty.</Card>
      ) : null}
    </div>
  )
}

export default AdminAnalytics

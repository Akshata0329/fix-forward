import { useEffect, useState } from 'react'
import { Plus, AlertCircle, RefreshCw, Inbox, ChevronLeft, ChevronRight } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import IssueFilterBar from '../components/issues/IssueFilterBar'
import IssueCard from '../components/issues/IssueCard'
import { fetchIssues } from '../services/issueService'
import { useToast } from '../hooks/useToast'

function Issues() {
  const { showToast } = useToast()

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [status, setStatus] = useState('All')
  const [nearbyCoords, setNearbyCoords] = useState(null)
  const [radiusKm, setRadiusKm] = useState(5)
  const [locating, setLocating] = useState(false)
  const [page, setPage] = useState(1)

  const [issues, setIssues] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 9, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let cancelled = false
    Promise.resolve()
      .then(() => {
        if (cancelled) return null
        setLoading(true)
        setError('')
        return fetchIssues({
          search: debouncedSearch,
          category,
          status,
          ...(nearbyCoords ? { lat: nearbyCoords.lat, lng: nearbyCoords.lng, radiusKm } : {}),
          page,
          limit: 9,
        })
      })
      .then((response) => {
        if (cancelled || !response) return
        setIssues(response?.data?.issues || [])
        setPagination(response?.data?.pagination || { page: 1, limit: 9, total: 0, totalPages: 1 })
      })
      .catch((err) => {
        if (cancelled) return
        setIssues([])
        setError(err.message || 'Unable to load issues from server.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [debouncedSearch, category, status, nearbyCoords, radiusKm, page, reloadKey])

  const loadIssues = () => setReloadKey((k) => k + 1)

  const handleRequestNearby = () => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation is not supported on this device.', 'warning')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setNearbyCoords({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        })
        setPage(1)
        setLocating(false)
      },
      (err) => {
        showToast(
          err.code === 1
            ? 'Location permission denied. You can still browse all issues.'
            : 'Unable to retrieve your current coordinates.',
          'warning',
        )
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  const handleResetFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setCategory('All')
    setStatus('All')
    setNearbyCoords(null)
    setRadiusKm(5)
    setPage(1)
  }

  return (
    <div className="min-h-full bg-civic-bg px-4 py-10 text-civic-text-primary sm:px-6 sm:py-12">
      <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow="Community Issues"
        title="Explore Issues"
        description="Discover local infrastructure problems reported by citizens, filter by category, status, or nearby distance, and support neighbourhood reports."
        theme="citizenDark"
        actions={
          <Button to="/report" variant="primaryDark">
            <Plus size={18} />
            Report an Issue
          </Button>
        }
      />

      <div className="space-y-6">
        <IssueFilterBar
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={(value) => {
            setCategory(value)
            setPage(1)
          }}
          status={status}
          onStatusChange={(value) => {
            setStatus(value)
            setPage(1)
          }}
          nearbyCoords={nearbyCoords}
          radiusKm={radiusKm}
          onRadiusChange={(value) => {
            setRadiusKm(value)
            setPage(1)
          }}
          onRequestNearby={handleRequestNearby}
          onClearNearby={() => {
            setNearbyCoords(null)
            setPage(1)
          }}
          locating={locating}
          onReset={handleResetFilters}
        />

        {loading && (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading issues">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="animate-pulse overflow-hidden rounded-civic-card border border-civic-border bg-civic-surface">
                <div className="h-36 bg-civic-surface-raised" />
                <div className="p-6 space-y-3">
                  <div className="h-4 w-24 rounded bg-civic-surface-overlay" />
                  <div className="h-5 w-3/4 rounded bg-civic-surface-overlay" />
                  <div className="h-12 w-full rounded bg-civic-surface-raised" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <Card variant="citizenDark" className="p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-state-error/20 bg-state-error/10 text-state-error">
              <AlertCircle size={24} />
            </div>
            <h2 className="text-lg font-bold text-civic-text-primary">Could Not Load Issues</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-civic-text-secondary">{error}</p>
            <div className="mt-5">
              <Button variant="outlineDark" size="sm" onClick={loadIssues}>
                <RefreshCw size={15} />
                Retry
              </Button>
            </div>
          </Card>
        )}

        {!loading && !error && issues.length === 0 && (
          <Card variant="citizenDark" className="p-10 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-civic-emerald/20 bg-civic-emerald/10 text-civic-emerald">
              <Inbox size={24} />
            </div>
            <h2 className="text-lg font-bold text-civic-text-primary">No Matching Issues Found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-civic-text-secondary">
              There are no civic reports matching your current filters or radius yet.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button to="/report" variant="primaryDark" size="sm">Report First Issue</Button>
              {(search || category !== 'All' || status !== 'All' || nearbyCoords) && (
                <Button variant="outlineDark" size="sm" onClick={handleResetFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          </Card>
        )}

        {!loading && !error && issues.length > 0 && (
          <>
            <div className="flex items-center justify-between text-xs font-medium text-civic-text-muted">
              <span>
                Showing {issues.length} of {pagination.total} report{pagination.total === 1 ? '' : 's'}
              </span>
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {issues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <Button
                  variant="outlineDark"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={16} />
                  Previous
                </Button>
                <span className="px-2 text-sm font-semibold text-civic-text-secondary">
                  {pagination.page} / {pagination.totalPages}
                </span>
                <Button
                  variant="outlineDark"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight size={16} />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      </div>
    </div>
  )
}

export default Issues

import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  LocateFixed,
  List,
  LoaderCircle,
  Map,
  MapPin,
  MapPinned,
  RotateCcw,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import Select from '../components/common/Select'
import CityPulseMap from '../components/map/CityPulseMap'
import { fetchIssues } from '../services/issueService'
import { fetchCityPulsePage, parseCityPulseResponse } from '../services/cityPulseService'
import {
  getPriorityLabel,
  getPriorityStyle,
  getStatusLabel,
  getStatusStyle,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from '../utils/issueMeta'
import { getMapCoordinates } from '../utils/geoPoint'

const INITIAL_FILTERS = { category: 'All', status: 'All', priority: 'All' }
const PRIORITY_LEGEND = [
  { value: 'critical', color: '#e11d48' },
  { value: 'high', color: '#ef4444' },
  { value: 'medium', color: '#d97706' },
  { value: 'low', color: '#059669' },
]

function getIssueId(issue) {
  return issue.id || issue._id
}

function formatCreatedAt(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function IssueList({ issues, loading, error }) {
  if (loading && issues.length === 0) {
    return (
      <div className="p-10 text-center text-sm text-civic-text-muted" role="status">
        <LoaderCircle size={20} className="mx-auto mb-2 animate-spin text-civic-emerald" />
        Loading reported issues...
      </div>
    )
  }

  if (error && issues.length === 0) return null

  if (issues.length === 0) {
    return (
      <div className="p-10 text-center">
        <MapPin size={24} className="mx-auto mb-2 text-civic-text-muted" />
        <h2 className="font-semibold text-civic-text-primary">No reports match these filters</h2>
        <p className="mt-1 text-sm text-civic-text-muted">Try changing a filter to explore more city reports.</p>
      </div>
    )
  }

  return (
    <div className="divide-y divide-civic-border">
      {issues.map((issue) => {
        const issueId = getIssueId(issue)
        const locationAvailable = Boolean(getMapCoordinates(issue.location))
        const content = (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold text-civic-text-primary group-hover:text-civic-emerald">
                  {issue.title || 'Civic issue'}
                </h2>
                <p className="mt-1 text-sm text-civic-text-muted">
                  {issue.category || 'Uncategorized'}
                  {issue.address ? ` · ${issue.address}` : ''}
                </p>
              </div>
              <ArrowUpRight size={17} className="shrink-0 text-civic-text-muted group-hover:text-civic-emerald" />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${getPriorityStyle(issue.priority, 'citizenDark')}`}>
                {getPriorityLabel(issue.priority)} priority
              </span>
              <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${getStatusStyle(issue.status, 'citizenDark')}`}>
                {getStatusLabel(issue.status)}
              </span>
              {!locationAvailable && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-300">
                  <MapPin size={13} /> Location not mapped
                </span>
              )}
              {formatCreatedAt(issue.createdAt) && (
                <span className="ml-auto text-xs text-civic-text-muted">{formatCreatedAt(issue.createdAt)}</span>
              )}
            </div>
          </>
        )

        return (
          <div key={issueId || `${issue.title}-${issue.createdAt}`} className="p-4 sm:p-5">
            {issueId ? (
              <Link to={`/issues/${encodeURIComponent(issueId)}`} className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                {content}
              </Link>
            ) : (
              <div className="group">{content}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function CityPulse() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [issues, setIssues] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [view, setView] = useState('map')
  const [userLocation, setUserLocation] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const requestGeneration = useRef(0)

  useEffect(() => {
    let cancelled = false
    const generation = ++requestGeneration.current

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetchCityPulsePage(filters, 1, fetchIssues)
        if (cancelled || requestGeneration.current !== generation) return
        const result = parseCityPulseResponse(response)
        setIssues(result.issues)
        setPagination(result.pagination)
      } catch (requestError) {
        if (!cancelled && requestGeneration.current === generation) {
          setError(requestError.message || 'Unable to load city issue reports.')
        }
      } finally {
        if (!cancelled && requestGeneration.current === generation) setLoading(false)
      }
    }, 180)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [filters, reloadKey])

  const updateFilter = (key, value) => {
    requestGeneration.current += 1
    setLoading(true)
    setLoadingMore(false)
    setError('')
    setIssues([])
    setPagination(null)
    setFilters((current) => ({ ...current, [key]: value }))
  }

  const clearFilters = () => {
    requestGeneration.current += 1
    setLoading(true)
    setLoadingMore(false)
    setError('')
    setIssues([])
    setPagination(null)
    setFilters(INITIAL_FILTERS)
  }

  const refreshIssues = () => {
    requestGeneration.current += 1
    setLoading(true)
    setLoadingMore(false)
    setError('')
    setIssues([])
    setPagination(null)
    setReloadKey((key) => key + 1)
  }

  const handleLoadMore = async () => {
    if (!pagination || loadingMore || pagination.page >= pagination.totalPages) return
    const generation = requestGeneration.current
    const nextPage = pagination.page + 1
    setLoadingMore(true)
    setError('')
    try {
      const response = await fetchCityPulsePage(filters, nextPage, fetchIssues)
      if (requestGeneration.current !== generation) return
      const result = parseCityPulseResponse(response)
      setIssues((current) => {
        const knownIds = new Set(current.map(getIssueId).filter(Boolean))
        return [
          ...current,
          ...result.issues.filter((issue) => !getIssueId(issue) || !knownIds.has(getIssueId(issue))),
        ]
      })
      setPagination(result.pagination)
    } catch (requestError) {
      if (requestGeneration.current === generation) {
        setError(requestError.message || 'Unable to load more city issue reports.')
      }
    } finally {
      if (requestGeneration.current === generation) setLoadingMore(false)
    }
  }

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Browser location is unavailable on this device.')
      return
    }

    setLocating(true)
    setLocationError('')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        if (!getMapCoordinates({ coordinates: [lng, lat] })) {
          setLocationError('The browser returned an invalid location.')
        } else {
          setUserLocation({ lat, lng })
        }
        setLocating(false)
      },
      (geoError) => {
        setLocationError(
          geoError.code === 1
            ? 'Location permission was denied. You can continue exploring the map without it.'
            : 'Could not determine your location. You can continue exploring the map without it.',
        )
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const mappedCount = issues.filter((issue) => getMapCoordinates(issue.location)).length
  const canLoadMore = pagination && pagination.page < pagination.totalPages
  const hasActiveFilters = Object.values(filters).some((value) => value !== 'All')

  return (
    <div className="mx-auto min-h-full max-w-7xl bg-civic-bg px-4 py-8 text-civic-text-primary sm:px-6 sm:py-12">
      <section className="relative mb-7 border-y border-civic-border py-7 sm:py-9">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-end">
          <div className="max-w-2xl">
            <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-civic-emerald">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-civic-emerald/40" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-civic-emerald" />
              </span>
              Community issue map
            </p>
            <h1 className="max-w-xl text-5xl font-bold leading-[0.95] tracking-[-0.04em] text-civic-text-primary sm:text-7xl">
              City <span className="text-civic-lime">Pulse</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-civic-text-secondary sm:text-base">
              See what needs attention across your community. Explore reported issues, spot nearby patterns, and follow each report to its outcome.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Button to="/report" variant="limeDark">
                <MapPinned size={16} />
                Report an issue
              </Button>
              <span className="text-xs text-civic-text-muted">Every marker links to its full report.</span>
            </div>
          </div>
          <div className="border-l border-civic-border-strong pl-5">
            <div>
              <p className="text-3xl font-bold tabular-nums tracking-tight text-civic-text-primary">
                {loading || error || !pagination ? '—' : pagination.total.toLocaleString()}
              </p>
              <p className="mt-1 text-xs leading-5 text-civic-text-muted">reports match the current view</p>
            </div>
            <div className="mt-5 border-t border-civic-border pt-5">
              <p className="text-xl font-bold tabular-nums text-civic-emerald">
                {loading || error || !pagination ? '—' : `${mappedCount} / ${issues.length}`}
              </p>
              <p className="mt-1 text-xs leading-5 text-civic-text-muted">loaded reports with valid locations</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mb-5 border-b border-civic-border pb-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-civic-lime">Explore the city</p>
            <h2 className="mt-1 text-lg font-semibold text-civic-text-primary">Filter reports</h2>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-civic-control px-3 py-2 text-xs font-semibold text-civic-emerald transition hover:bg-civic-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <RotateCcw size={14} />
              Clear filters
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-civic-text-secondary">
            Category
            <Select
              value={filters.category}
              onChange={(event) => updateFilter('category', event.target.value)}
              className="mt-1.5"
            >
              <option value="All">All categories</option>
              {ISSUE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
            </Select>
          </label>
          <label className="text-xs font-semibold text-civic-text-secondary">
            Status
            <Select
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value)}
              className="mt-1.5"
            >
              <option value="All">All statuses</option>
              {ISSUE_STATUSES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
          <label className="text-xs font-semibold text-civic-text-secondary">
            Priority
            <Select
              value={filters.priority}
              onChange={(event) => updateFilter('priority', event.target.value)}
              className="mt-1.5"
            >
              <option value="All">All priorities</option>
              {ISSUE_PRIORITIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
        </div>
      </section>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div aria-live="polite">
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-civic-text-muted"><LoaderCircle size={15} className="animate-spin text-civic-emerald" /> Loading matching reports...</p>
          ) : pagination ? (
            <p className="text-sm text-civic-text-secondary">
              Showing <span className="font-semibold text-civic-text-primary">{issues.length}</span> of{' '}
              <span className="font-semibold text-civic-text-primary">{pagination.total}</span> matching reports
              <span className="text-civic-text-muted"> · {mappedCount} with valid map locations</span>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondaryDark"
            size="sm"
            onClick={handleUseMyLocation}
            disabled={locating}
            aria-label="Use my current location"
          >
            <LocateFixed size={15} />
            {locating ? 'Locating...' : 'Use my location'}
          </Button>
          <div className="inline-flex rounded-civic-control border border-civic-border bg-civic-surface-raised p-1" aria-label="Choose map or list view">
            <button
              type="button"
              onClick={() => setView('map')}
              aria-pressed={view === 'map'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${view === 'map' ? 'bg-civic-emerald text-civic-on-accent' : 'text-civic-text-secondary hover:bg-civic-surface-overlay'}`}
            >
              <Map size={15} /> Map
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              aria-pressed={view === 'list'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${view === 'list' ? 'bg-civic-emerald text-civic-on-accent' : 'text-civic-text-secondary hover:bg-civic-surface-overlay'}`}
            >
              <List size={15} /> List
            </button>
          </div>
        </div>
      </div>

      {locationError && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-state-warning/30 bg-state-warning/10 px-4 py-3 text-sm text-amber-200" role="status">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{locationError}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-state-error/25 bg-state-error/10 px-4 py-3 text-sm text-red-200 sm:flex-row sm:items-center" role="alert">
          <AlertCircle size={18} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <Button
            variant="outlineDark"
            size="sm"
            onClick={() => issues.length > 0 ? handleLoadMore() : refreshIssues()}
            disabled={loading || loadingMore}
          >
            <RefreshCw size={14} /> Retry
          </Button>
        </div>
      )}

      <Card variant="citizenDark" className="overflow-hidden">
        <div className={view === 'map' ? 'block' : 'hidden'}>
          <CityPulseMap issues={issues} userLocation={userLocation} visible={view === 'map'} />
          {!loading && issues.length === 0 && !error && (
            <div className="border-t border-civic-border px-5 py-4 text-sm text-civic-text-secondary">
              No issue reports match these filters. Try another category, status, or priority.
            </div>
          )}
          {!loading && issues.length > 0 && mappedCount === 0 && (
            <div className="border-t border-state-warning/20 bg-state-warning/10 px-5 py-3 text-sm text-amber-200">
              These reports do not have valid coordinates yet. They remain available in the list view.
            </div>
          )}
          {!loading && mappedCount > 0 && mappedCount < issues.length && (
            <div className="border-t border-civic-border px-5 py-3 text-xs text-civic-text-muted">
              {issues.length - mappedCount} report{issues.length - mappedCount === 1 ? '' : 's'} without valid coordinates are omitted from map markers.
            </div>
          )}
        </div>
        <div className={view === 'list' ? 'block' : 'hidden'}>
          <IssueList issues={issues} loading={loading} error={error} />
        </div>
      </Card>

      {view === 'map' && (
        <div className="mt-4 flex flex-col gap-3 rounded-civic-control border border-civic-border bg-civic-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-xs font-semibold text-civic-text-secondary">Marker priority</span>
            {PRIORITY_LEGEND.map(({ value, color }) => (
              <span key={value} className="inline-flex items-center gap-1.5 text-xs text-civic-text-muted">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                {getPriorityLabel(value)}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5 text-xs text-civic-text-muted">
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-civic-emerald px-1 text-[9px] font-bold text-civic-on-accent">#</span>
              Cluster of reports
            </span>
          </div>
          {userLocation && (
            <span className="inline-flex items-center gap-1.5 text-xs text-civic-text-muted">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-civic-text-primary bg-civic-bg shadow" />
              Your location
            </span>
          )}
        </div>
      )}

      {canLoadMore && (
        <div className="mt-5 flex justify-center">
          <Button variant="secondaryDark" onClick={handleLoadMore} disabled={loadingMore}>
            {loadingMore ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={15} />}
            {loadingMore ? 'Loading more reports...' : 'Load more reports'}
          </Button>
        </div>
      )}
    </div>
  )
}

export default CityPulse

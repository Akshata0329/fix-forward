import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { AlertCircle, MapPin, RefreshCw } from 'lucide-react'
import Button from '../common/Button'
import { fetchAdminMapIssues } from '../../services/adminService'
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES, ISSUE_STATUSES } from '../../utils/issueMeta'
import { getMapCoordinates } from '../../utils/geoPoint'
import { createEmeraldMarkerIcon } from './leafletIcon'
import {
  SAFE_REACT_MAP_OPTIONS,
  createOpenStreetMapLayer,
  destroyLeafletMap,
} from './mapLayers'

function AdminCityMap() {
  const mapContainerRef = useRef(null)
  const [filters, setFilters] = useState({ category: 'All', status: 'All', priority: 'All' })
  const [issues, setIssues] = useState([])
  const [totalWithCoordinates, setTotalWithCoordinates] = useState(0)
  const [withoutCoordinatesCount, setWithoutCoordinatesCount] = useState(0)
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
        return fetchAdminMapIssues(filters)
      })
      .then((response) => {
        if (cancelled || !response) return
        setIssues(response?.data?.issues || [])
        setTotalWithCoordinates(response?.data?.totalWithCoordinates || 0)
        setWithoutCoordinatesCount(response?.data?.withoutCoordinatesCount || 0)
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || 'Unable to load issue locations.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [filters, reloadKey])

  useEffect(() => {
    const container = mapContainerRef.current
    if (!container || loading || error) return undefined

    const mappedIssues = issues.filter((issue) => getMapCoordinates(issue.location))
    if (mappedIssues.length === 0) return undefined

    const firstCoordinates = getMapCoordinates(mappedIssues[0].location)
    const map = L.map(container, {
      ...SAFE_REACT_MAP_OPTIONS,
      center: [firstCoordinates.lat, firstCoordinates.lng],
      zoom: 12,
      scrollWheelZoom: false,
    })
    createOpenStreetMapLayer().addTo(map)

    const markers = mappedIssues.map((issue) => {
      const { lat, lng } = getMapCoordinates(issue.location)
      const marker = L.marker([lat, lng], { icon: createEmeraldMarkerIcon() }).addTo(map)
      const popup = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = issue.title || 'Civic issue'
      const details = document.createElement('p')
      details.textContent = `${issue.category} · ${issue.priority} priority · ${String(issue.status || 'unknown').replaceAll('_', ' ')}`
      const address = document.createElement('p')
      address.textContent = issue.address || 'Address unavailable'
      popup.append(title, details, address)
      marker.bindPopup(popup)
      return marker
    })

    if (markers.length > 1) {
      const bounds = L.featureGroup(markers).getBounds()
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: false })
      }
    }

    return () => destroyLeafletMap(map)
  }, [issues, loading, error])

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }))
  }
  const mappedCount = issues.filter((issue) => getMapCoordinates(issue.location)).length

  return (
    <section className="overflow-hidden border-y border-admin-border">
      <div className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-white font-semibold">
            <MapPin size={17} className="text-emerald-400" />
            City issue map
          </div>
          <p className="text-xs text-slate-400 mt-1">Live issue locations from the admin map API.</p>
        </div>
        <Button
          variant="adminOutline"
          size="sm"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={loading}
        >
          <RefreshCw size={14} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 border-y border-admin-border py-4 sm:grid-cols-3">
        <label className="text-xs text-slate-400">
          Category
          <select
            value={filters.category}
            onChange={(event) => updateFilter('category', event.target.value)}
            className="mt-1 w-full rounded-lg border border-admin-border-strong bg-admin-surface-alt px-3 py-2 text-sm text-admin-text-primary"
          >
            <option value="All">All categories</option>
            {ISSUE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          Status
          <select
            value={filters.status}
            onChange={(event) => updateFilter('status', event.target.value)}
            className="mt-1 w-full rounded-lg border border-admin-border-strong bg-admin-surface-alt px-3 py-2 text-sm text-admin-text-primary"
          >
            <option value="All">All statuses</option>
            {ISSUE_STATUSES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          Priority
          <select
            value={filters.priority}
            onChange={(event) => updateFilter('priority', event.target.value)}
            className="mt-1 w-full rounded-lg border border-admin-border-strong bg-admin-surface-alt px-3 py-2 text-sm text-admin-text-primary"
          >
            <option value="All">All priorities</option>
            {ISSUE_PRIORITIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      {error ? (
        <div className="m-5 rounded-xl border border-red-500/30 bg-red-950/20 p-5 flex items-center gap-3 text-sm text-red-200">
          <AlertCircle size={18} />
          <span className="flex-1">{error}</span>
          <Button variant="adminOutline" size="sm" onClick={() => setReloadKey((key) => key + 1)}>Retry</Button>
        </div>
      ) : loading ? (
        <div className="p-12 text-center text-sm text-slate-400">Loading issue locations...</div>
      ) : (
        <>
          {withoutCoordinatesCount > 0 && (
            <p className="px-5 pb-3 text-xs text-amber-300">
              {withoutCoordinatesCount} matching {withoutCoordinatesCount === 1 ? 'issue has' : 'issues have'} no coordinates and cannot be mapped.
            </p>
          )}
          {mappedCount > 0 ? (
            <div ref={mapContainerRef} className="h-[360px] sm:h-[480px] w-full z-0" aria-label="Admin city issue map" />
          ) : (
            <div className="p-12 text-center text-sm text-slate-400">
              No matching issues have map coordinates.
            </div>
          )}
          {mappedCount > 0 && (
            <p className="px-5 py-3 border-t border-[#1e3352] text-xs text-slate-400">
              Showing {mappedCount} of {totalWithCoordinates.toLocaleString()} located issues.
            </p>
          )}
        </>
      )}
    </section>
  )
}

export default AdminCityMap

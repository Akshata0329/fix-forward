import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { MapPin } from 'lucide-react'
import { createEmeraldMarkerIcon } from './leafletIcon'
import {
  SAFE_REACT_MAP_OPTIONS,
  createOpenStreetMapLayer,
  destroyLeafletMap,
} from './mapLayers'
import { getMapCoordinates } from '../../utils/geoPoint'

/**
 * Read-only Leaflet + OpenStreetMap view for displaying a single issue location.
 * Gracefully renders a fallback state when coordinates are unavailable.
 */
function IssueMap({ location, title, address }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)

  const coordinates = getMapCoordinates(location)
  const lat = coordinates?.lat
  const lng = coordinates?.lng
  const hasValidCoords = Number.isFinite(lat) && Number.isFinite(lng)

  useEffect(() => {
    if (!hasValidCoords || !containerRef.current) return undefined

    const map = L.map(containerRef.current, {
      ...SAFE_REACT_MAP_OPTIONS,
      center: [lat, lng],
      zoom: 15,
      scrollWheelZoom: false,
    })

    createOpenStreetMapLayer().addTo(map)

    const marker = L.marker([lat, lng], {
      icon: createEmeraldMarkerIcon(),
    }).addTo(map)

    if (title || address) {
      const popup = document.createElement('div')
      if (title) {
        const strong = document.createElement('strong')
        strong.textContent = title
        popup.appendChild(strong)
      }
      if (address) {
        const line = document.createElement('div')
        line.textContent = address
        popup.appendChild(line)
      }
      marker.bindPopup(popup)
    }

    mapRef.current = map

    return () => {
      destroyLeafletMap(map)
      mapRef.current = null
    }
  }, [hasValidCoords, lat, lng, title, address])

  if (!hasValidCoords) {
    return (
      <div className="rounded-xl border border-dashed border-civic-border-strong bg-civic-surface-raised p-5 text-center">
        <MapPin size={22} className="mx-auto mb-2 text-civic-text-muted" />
        <p className="text-xs font-semibold text-civic-text-secondary">Coordinates Not Provided</p>
        <p className="mt-1 text-xs text-civic-text-muted">
          Reported with address only: {address || 'Address unavailable'}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="z-0 h-52 w-full overflow-hidden rounded-xl border border-civic-border"
        aria-label="Issue location map"
      />
      <p className="text-[11px] text-civic-text-muted">
        GeoJSON Point: [{lng}, {lat}]
      </p>
    </div>
  )
}

export default IssueMap

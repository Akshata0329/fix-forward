import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { getPriorityLabel, getStatusLabel } from '../../utils/issueMeta'
import { getMapCoordinates } from '../../utils/geoPoint'
import {
  SAFE_REACT_MAP_OPTIONS,
  createOpenStreetMapLayer,
  destroyLeafletMap,
} from './mapLayers'
import { createPriorityMarkerIcon } from './leafletIcon'

function createClusterIcon(cluster) {
  const count = cluster.getChildCount()
  const size = count < 10 ? 40 : count < 100 ? 48 : 56

  return L.divIcon({
    className: 'city-pulse-cluster',
    html: `<span style="width:${size}px;height:${size}px;border-radius:9999px;background:#34d399;color:#052e22;border:3px solid #bef264;box-shadow:0 8px 24px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;">${count}</span>`,
    iconSize: [size, size],
  })
}

function createIssuePopup(issue) {
  const popup = document.createElement('div')
  popup.className = 'min-w-44 space-y-1 text-civic-text-primary'

  const title = document.createElement('strong')
  title.className = 'block text-sm font-semibold'
  title.textContent = issue.title || 'Civic issue'
  popup.appendChild(title)

  const details = document.createElement('p')
  details.className = 'text-xs text-civic-text-secondary'
  details.textContent = `${issue.category || 'Uncategorized'} · ${getPriorityLabel(issue.priority)} priority`
  popup.appendChild(details)

  const status = document.createElement('p')
  status.className = 'text-xs text-civic-text-secondary'
  status.textContent = `Status: ${getStatusLabel(issue.status)}`
  popup.appendChild(status)

  const issueId = issue.id || issue._id
  if (issueId) {
    const link = document.createElement('a')
    link.href = `/issues/${encodeURIComponent(issueId)}`
    link.className = 'mt-2 inline-block text-xs font-semibold text-civic-emerald hover:text-civic-emerald-hover'
    link.textContent = 'View issue details'
    popup.appendChild(link)
  }

  return popup
}

function CityPulseMap({ issues, userLocation, visible }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const clusterRef = useRef(null)
  const userMarkerRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current) return undefined

    const map = L.map(containerRef.current, {
      ...SAFE_REACT_MAP_OPTIONS,
      center: [20, 0],
      zoom: 2,
      scrollWheelZoom: false,
      worldCopyJump: true,
    })
    createOpenStreetMapLayer().addTo(map)
    L.control.scale({ imperial: false }).addTo(map)

    const clusters = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: createClusterIcon,
    })
    clusters.addTo(map)
    mapRef.current = map
    clusterRef.current = clusters

    return () => {
      destroyLeafletMap(map)
      mapRef.current = null
      clusterRef.current = null
      userMarkerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const clusters = clusterRef.current
    if (!map || !clusters) return

    userMarkerRef.current?.remove()
    userMarkerRef.current = null
    clusters.clearLayers()
    const markers = []

    for (const issue of issues) {
      const coordinates = getMapCoordinates(issue.location)
      if (!coordinates) continue

      const marker = L.marker([coordinates.lat, coordinates.lng], {
        icon: createPriorityMarkerIcon(issue.priority),
        title: issue.title || 'Civic issue',
      })
      marker.bindPopup(createIssuePopup(issue))
      markers.push(marker)
    }

    clusters.addLayers(markers)

    if (userLocation) {
      userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        color: '#ffffff',
        weight: 3,
        fillColor: '#0f172a',
        fillOpacity: 1,
      }).bindPopup('Your location').addTo(map)
      map.setView([userLocation.lat, userLocation.lng], 13, { animate: false })
    } else if (markers.length === 1) {
      const coordinates = markers[0].getLatLng()
      map.setView(coordinates, 14, { animate: false })
    } else if (markers.length > 1) {
      const bounds = clusters.getBounds()
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: false })
    }
  }, [issues, userLocation])

  useEffect(() => {
    const map = mapRef.current
    if (!visible || !map) return undefined

    const frame = window.requestAnimationFrame(() => map.invalidateSize())
    return () => window.cancelAnimationFrame(frame)
  }, [visible])

  return (
    <div
    ref={containerRef}
    className="h-[440px] w-full border-b border-civic-border sm:h-[560px]"
      aria-label="City Pulse map of reported civic issues"
      role="region"
    />
  )
}

export default CityPulseMap

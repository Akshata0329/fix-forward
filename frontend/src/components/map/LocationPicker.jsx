import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { LocateFixed, MapPin, X } from 'lucide-react'
import { createEmeraldMarkerIcon } from './leafletIcon'
import {
  SAFE_REACT_MAP_OPTIONS,
  createOpenStreetMapLayer,
  destroyLeafletMap,
} from './mapLayers'

const DEFAULT_CENTER = [12.9716, 77.5946] // Bengaluru default view

/**
 * Interactive Leaflet + OpenStreetMap coordinate picker.
 * Click map or drag marker to select [latitude, longitude]; geolocation is opt-in only.
 */
function LocationPicker({ value, onChange }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const onChangeRef = useRef(onChange)
  const initialValueRef = useRef(value)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState('')

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined

    const initial = initialValueRef.current
    const initialCenter =
      initial && Number.isFinite(initial.lat) && Number.isFinite(initial.lng)
        ? [initial.lat, initial.lng]
        : DEFAULT_CENTER

    const map = L.map(containerRef.current, {
      ...SAFE_REACT_MAP_OPTIONS,
      center: initialCenter,
      zoom: initial ? 15 : 12,
    })

    createOpenStreetMapLayer().addTo(map)

    const placeMarker = (lat, lng) => {
      const roundedLat = Number(lat.toFixed(6))
      const roundedLng = Number(lng.toFixed(6))

      if (!markerRef.current) {
        markerRef.current = L.marker([roundedLat, roundedLng], {
          draggable: true,
          icon: createEmeraldMarkerIcon(),
        }).addTo(map)

        markerRef.current.on('dragend', (event) => {
          const pos = event.target.getLatLng()
          onChangeRef.current({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          })
        })
      } else {
        markerRef.current.setLatLng([roundedLat, roundedLng])
      }

      onChangeRef.current({ lat: roundedLat, lng: roundedLng })
    }

    if (initial && Number.isFinite(initial.lat) && Number.isFinite(initial.lng)) {
      placeMarker(initial.lat, initial.lng)
    }

    map.on('click', (event) => {
      setGeoError('')
      placeMarker(event.latlng.lat, event.latlng.lng)
    })

    mapRef.current = map

    return () => {
      destroyLeafletMap(map)
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  // Sync external coordinate resets or updates cleanly
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!value || !Number.isFinite(value.lat) || !Number.isFinite(value.lng)) {
      if (markerRef.current) {
        markerRef.current.remove()
        markerRef.current = null
      }
      return
    }

    if (!markerRef.current) {
      markerRef.current = L.marker([value.lat, value.lng], {
        draggable: true,
        icon: createEmeraldMarkerIcon(),
      }).addTo(map)

      markerRef.current.on('dragend', (event) => {
        const pos = event.target.getLatLng()
        onChangeRef.current({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        })
      })
    } else {
      markerRef.current.setLatLng([value.lat, value.lng])
    }
  }, [value])

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is not supported on this device.')
      return
    }

    setLocating(true)
    setGeoError('')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6))
        const lng = Number(position.coords.longitude.toFixed(6))
        if (mapRef.current) {
          mapRef.current.setView([lat, lng], 16)
        }
        onChange({ lat, lng })
        setLocating(false)
      },
      (err) => {
        setGeoError(
          err.code === 1
            ? 'Location permission denied. You can click the map or enter an address manually.'
            : 'Unable to determine your location. Click on the map to drop a pin.',
        )
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-civic-text-muted">
          <MapPin size={15} className="text-civic-emerald" />
          <span>Click anywhere on the map or drag the pin to set exact coordinates (optional).</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-civic-control border border-civic-border-strong bg-civic-surface-overlay px-3 py-1.5 text-xs font-semibold text-civic-emerald transition hover:bg-civic-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-wait disabled:opacity-50"
          >
            <LocateFixed size={14} />
            {locating ? 'Locating...' : 'Use My Location'}
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 rounded-civic-control border border-civic-border bg-civic-surface-raised px-2.5 py-1.5 text-xs font-semibold text-civic-text-secondary transition hover:bg-civic-surface-overlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <X size={13} />
              Clear Pin
            </button>
          )}
        </div>
      </div>

      {geoError && (
        <p role="status" className="rounded-lg border border-state-warning/30 bg-state-warning/10 px-3 py-2 text-xs text-amber-200">
          {geoError}
        </p>
      )}

      <div
        ref={containerRef}
        className="z-0 h-64 w-full overflow-hidden rounded-xl border border-civic-border"
        aria-label="Issue location map picker"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-civic-text-muted">
        {value ? (
          <span>
            Selected coordinates:             <strong className="text-civic-text-secondary">Lat {value.lat}, Lng {value.lng}</strong>
          </span>
        ) : (
          <span>No map pin selected — manual address will still be saved.</span>
        )}
        <span className="text-[11px] text-civic-text-muted">Stored as GeoJSON [lng, lat]</span>
      </div>
    </div>
  )
}

export default LocationPicker

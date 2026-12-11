import L from 'leaflet'

export const SAFE_REACT_MAP_OPTIONS = {
  zoomAnimation: false,
  fadeAnimation: false,
  markerZoomAnimation: false,
}

export function destroyLeafletMap(map) {
  if (!map) return
  try {
    map.stop()
    map.remove()
  } catch {
    // Ignore teardown errors when React unmounts mid-transition.
  }
}

export function createOpenStreetMapLayer() {
  return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  })
}

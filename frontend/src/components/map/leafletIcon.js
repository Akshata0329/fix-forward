import L from 'leaflet'

/**
 * Custom emerald pin icon rendered via SVG divIcon so markers never rely
 * on Leaflet default PNG asset paths in Vite builds.
 */
export function createEmeraldMarkerIcon() {
  return L.divIcon({
    className: 'fixforward-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:#059669;border:3px solid #ffffff;box-shadow:0 4px 10px rgba(0,0,0,0.28);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;"><span style="width:8px;height:8px;border-radius:9999px;background:#bef264;transform:rotate(45deg);"></span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  })
}

const PRIORITY_MARKER_COLORS = {
  critical: '#e11d48',
  high: '#ef4444',
  medium: '#d97706',
  low: '#059669',
}

export function createPriorityMarkerIcon(priority) {
  const color = PRIORITY_MARKER_COLORS[String(priority || '').toLowerCase()] || PRIORITY_MARKER_COLORS.medium
  return L.divIcon({
    className: 'city-pulse-issue-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:${color};border:3px solid #ffffff;box-shadow:0 4px 10px rgba(15,23,42,0.28);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;"><span style="width:7px;height:7px;border-radius:9999px;background:#ffffff;transform:rotate(45deg);"></span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  })
}

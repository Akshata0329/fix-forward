import ApiError from './ApiError.js'

const EARTH_RADIUS_KM = 6378.1
const MIN_RADIUS_KM = 0.1
const MAX_RADIUS_KM = 100
const DEFAULT_RADIUS_KM = 5

/**
 * Validates GeoJSON coordinate pair in [longitude, latitude] order.
 */
export function isValidLngLat(lng, lat) {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  )
}

/**
 * Parses and validates optional geospatial query params (lat, lng, radiusKm).
 * Returns null if neither lat nor lng is provided, or throws 400 on partial/invalid coords.
 */
export function parseGeoQuery({ lat, lng, radiusKm } = {}) {
  const hasLat = lat !== undefined && lat !== '' && lat !== null
  const hasLng = lng !== undefined && lng !== '' && lng !== null

  if (!hasLat && !hasLng) {
    return null
  }

  if (!hasLat || !hasLng) {
    throw new ApiError(400, 'Both lat and lng query parameters are required for nearby filtering.')
  }

  const parsedLat = Number(lat)
  const parsedLng = Number(lng)

  if (!isValidLngLat(parsedLng, parsedLat)) {
    throw new ApiError(400, 'Invalid coordinates. Latitude must be [-90, 90] and longitude [-180, 180].')
  }

  let parsedRadiusKm = DEFAULT_RADIUS_KM
  if (radiusKm !== undefined && radiusKm !== '' && radiusKm !== null) {
    const rawRadius = Number(radiusKm)
    if (!Number.isFinite(rawRadius) || rawRadius < MIN_RADIUS_KM || rawRadius > MAX_RADIUS_KM) {
      throw new ApiError(400, `radiusKm must be between ${MIN_RADIUS_KM} and ${MAX_RADIUS_KM} km.`)
    }
    parsedRadiusKm = rawRadius
  }

  return {
    lng: parsedLng,
    lat: parsedLat,
    radiusKm: parsedRadiusKm,
    radians: parsedRadiusKm / EARTH_RADIUS_KM,
  }
}

/**
 * Computes great-circle distance in kilometers between two GeoJSON [lng, lat] points.
 */
export function haversineDistanceKm(coordsA, coordsB) {
  if (!Array.isArray(coordsA) || !Array.isArray(coordsB)) return null
  const [lng1, lat1] = coordsA
  const [lng2, lat2] = coordsB
  if (!isValidLngLat(lng1, lat1) || !isValidLngLat(lng2, lat2)) return null

  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2

  const distance = 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(distance * 100) / 100
}

import ApiError from '../utils/ApiError.js'
import { isValidLngLat } from '../utils/geo.js'

export function validateAiDraftInput(req, _res, next) {
  const body = req.body
  const errors = []

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next(new ApiError(400, 'A report draft is required.'))
  }

  for (const field of ['title', 'description']) {
    const value = body[field]
    if (value !== undefined && typeof value !== 'string') {
      errors.push(`${field} must be a string.`)
    } else if (typeof value === 'string' && value.length > (field === 'title' ? 140 : 3000)) {
      errors.push(`${field} cannot exceed ${field === 'title' ? 140 : 3000} characters.`)
    }
  }

  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  if (!title && !description) {
    errors.push('Enter a report title or description before requesting AI assistance.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid AI report draft.', errors))
  }

  return next()
}

export function validateAiDuplicateLocation(req, _res, next) {
  const { location } = req.body || {}
  if (location === undefined || location === null) return next()

  const coordinates = location.coordinates
  if (
    (location.type !== undefined && location.type !== 'Point') ||
    !Array.isArray(coordinates) ||
    coordinates.length !== 2 ||
    !isValidLngLat(Number(coordinates[0]), Number(coordinates[1]))
  ) {
    return next(new ApiError(400, 'Location must be a valid GeoJSON Point with [longitude, latitude] coordinates.'))
  }

  return next()
}

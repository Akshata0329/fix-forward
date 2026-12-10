import ApiError from '../utils/ApiError.js'

/**
 * 404 handler for unmatched API endpoints.
 */
export function notFound(_req, _res, next) {
  next(new ApiError(404, 'Route not found.'))
}

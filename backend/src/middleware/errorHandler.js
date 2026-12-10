import { env } from '../config/env.js'

const DATABASE_CONNECTION_ERRORS = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoServerSelectionError',
  'MongoTopologyClosedError',
])

/**
 * Centralized Express error-handling middleware.
 */
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500
  let message = err.message || 'Internal server error'
  let details = err.details || null
  const databaseUnavailable =
    DATABASE_CONNECTION_ERRORS.has(err.name) ||
    (err.name === 'MongooseError' && /buffering timed out/i.test(err.message || ''))

  if (databaseUnavailable) {
    statusCode = 503
    message = 'Database temporarily unavailable. Please retry shortly.'
    details = null
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400
    message = 'Invalid JSON request payload.'
  } else if (err.code === 11000) {
    statusCode = 409
    const fields = Object.keys(err.keyPattern || {})
    message = fields.length > 0 ? `Duplicate value for: ${fields.join(', ')}` : 'Resource already exists.'
  } else if (err.name === 'ValidationError') {
    statusCode = 400
    message = 'Validation failed.'
    details = Object.keys(err.errors || {}).map((field) => `Invalid value for ${field}.`)
  } else if (err.name === 'CastError') {
    statusCode = 400
    message = 'Invalid request identifier.'
  }

  if (statusCode >= 500 && !databaseUnavailable && (!err.isOperational || env.isProduction)) {
    message = 'Internal server error'
    details = null
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
  })
}

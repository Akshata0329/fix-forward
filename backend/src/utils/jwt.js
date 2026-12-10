import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import ApiError from './ApiError.js'

function ensureJwtSecret(secretOverride) {
  const secret = secretOverride || env.jwtSecret
  if (!secret) {
    throw new ApiError(500, 'Authentication is not configured: JWT_SECRET is missing.')
  }
  return secret
}

/**
 * Signs a JWT access token for an authenticated user.
 */
export function signAuthToken(payload, options = {}) {
  const secret = ensureJwtSecret(options.secret)
  const expiresIn = options.expiresIn || env.jwtExpiresIn

  return jwt.sign(payload, secret, { expiresIn, algorithm: 'HS256' })
}

/**
 * Verifies a JWT access token and normalizes expired/invalid token errors.
 */
export function verifyAuthToken(token, options = {}) {
  const secret = ensureJwtSecret(options.secret)

  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] })
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Session expired. Please sign in again.')
    }
    throw new ApiError(401, 'Invalid authentication token.')
  }
}

import ApiError from '../utils/ApiError.js'
import { verifyAuthToken } from '../utils/jwt.js'
import { defaultUserRepository, serializeUser } from '../services/auth.service.js'

/**
 * Factory for authentication middleware allowing repository injection in tests.
 */
export function createAuthenticateMiddleware({
  userRepo = defaultUserRepository,
  verifyToken = verifyAuthToken,
} = {}) {
  return async function authenticate(req, _res, next) {
    try {
      const authHeader = req.headers.authorization || ''
      if (!authHeader.startsWith('Bearer ')) {
        return next(new ApiError(401, 'Authentication required.'))
      }

      const token = authHeader.slice(7).trim()
      if (!token) {
        return next(new ApiError(401, 'Authentication token missing.'))
      }

      const decoded = verifyToken(token)
      const userId = decoded.sub
      if (!userId) {
        return next(new ApiError(401, 'Invalid authentication token payload.'))
      }

      const userDoc = await userRepo.findById(userId)
      if (!userDoc) {
        return next(new ApiError(401, 'User account no longer exists.'))
      }

      const tokenVersion = userDoc.tokenVersion ?? 0
      const decodedVersion = decoded.ver ?? 0
      if (!Number.isInteger(decodedVersion) || decodedVersion !== tokenVersion) {
        return next(new ApiError(401, 'Session expired. Please sign in again.'))
      }

      if (userDoc.isActive === false) {
        return next(new ApiError(403, 'This account has been deactivated.'))
      }

      req.user = serializeUser(userDoc)
      return next()
    } catch (error) {
      return next(error)
    }
  }
}

export const authenticate = createAuthenticateMiddleware()

/**
 * Optional authentication middleware: attaches req.user when a valid Bearer token
 * is present, or proceeds anonymously without failing when absent/invalid.
 */
export function createOptionalAuthenticateMiddleware({
  userRepo = defaultUserRepository,
  verifyToken = verifyAuthToken,
} = {}) {
  return async function optionalAuthenticate(req, _res, next) {
    try {
      const authHeader = req.headers.authorization || ''
      if (!authHeader.startsWith('Bearer ')) {
        return next()
      }

      const token = authHeader.slice(7).trim()
      if (!token) {
        return next()
      }

      const decoded = verifyToken(token)
      if (!decoded?.sub) {
        return next()
      }

      const userDoc = await userRepo.findById(decoded.sub)
      if (userDoc && userDoc.isActive !== false) {
        req.user = serializeUser(userDoc)
      }
      return next()
    } catch {
      return next()
    }
  }
}

export const optionalAuthenticate = createOptionalAuthenticateMiddleware()

/**
 * Role-based authorization guard for protected endpoints.
 */
export function authorize(...allowedRoles) {
  return function authorizeRole(req, _res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'))
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action.'))
    }

    return next()
  }
}

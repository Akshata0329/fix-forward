import { Router } from 'express'
import {
  register,
  login,
  getMe,
  logout,
  verifyAdminAccess,
} from '../controllers/auth.controller.js'
import { validateRegister, validateLogin } from '../middleware/validateAuth.js'
import { authenticate, authorize } from '../middleware/auth.middleware.js'
import { createRateLimitMiddleware } from '../middleware/rateLimit.middleware.js'

const defaultHandlers = {
  register,
  login,
  getMe,
  logout,
  verifyAdminAccess,
}

export function createAuthRouter({
  handlers = defaultHandlers,
  authenticateMiddleware = authenticate,
  authorizationMiddleware = authorize('admin'),
  registerRateLimit = createRateLimitMiddleware({
    windowMs: 60 * 60_000,
    maxRequests: 5,
  }),
  loginRateLimit = createRateLimitMiddleware({
    windowMs: 15 * 60_000,
    maxRequests: 10,
  }),
} = {}) {
  const router = Router()

  router.post('/register', registerRateLimit, validateRegister, handlers.register)
  router.post('/login', loginRateLimit, validateLogin, handlers.login)
  router.get('/me', authenticateMiddleware, handlers.getMe)
  router.post('/logout', authenticateMiddleware, handlers.logout)
  router.get(
    '/admin-check',
    authenticateMiddleware,
    authorizationMiddleware,
    handlers.verifyAdminAccess,
  )

  return router
}

export default createAuthRouter()

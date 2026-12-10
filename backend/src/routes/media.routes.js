import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware.js'
import { uploadIssueImagesMiddleware } from '../middleware/upload.middleware.js'
import { createRateLimitMiddleware } from '../middleware/rateLimit.middleware.js'
import { uploadIssueMedia } from '../controllers/media.controller.js'

const router = Router()

const uploadRateLimit = createRateLimitMiddleware({
  windowMs: 60 * 60_000,
  maxRequests: 20,
  keyGenerator: (req) => req.user?.id || req.ip || 'unknown',
})

router.post('/upload', authenticate, uploadRateLimit, uploadIssueImagesMiddleware, uploadIssueMedia)

export default router

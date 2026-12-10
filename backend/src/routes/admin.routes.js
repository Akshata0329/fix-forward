import { Router } from 'express'
import * as defaultHandlers from '../controllers/admin.controller.js'
import { authenticate, authorize } from '../middleware/auth.middleware.js'
import {
  validateAdminStatusUpdate,
  validateAdminAssign,
  validateResolutionEvidenceReview,
  validateResolutionEvidenceAssessment,
} from '../middleware/validateIssue.js'
import { createRateLimitMiddleware } from '../middleware/rateLimit.middleware.js'

const resolutionAssessmentRateLimit = createRateLimitMiddleware({
  windowMs: 60_000,
  maxRequests: 10,
  keyGenerator: (req) => req.user?.id || req.ip || 'unknown',
})

export function createAdminRouter({
  authenticateMiddleware = authenticate,
  authorizationMiddleware = authorize('admin'),
  handlers = defaultHandlers,
} = {}) {
  const router = Router()
  router.use(authenticateMiddleware, authorizationMiddleware)

  router.get('/overview', handlers.getAdminOverview)
  router.get('/analytics', handlers.getAdminAnalytics)
  router.get('/map', handlers.getAdminMapIssues)
  router.get('/activity', handlers.getAdminActivity)
  router.get('/issues', handlers.listAdminIssues)
  router.get('/assignees', handlers.listAdminAssignees)
  router.patch('/issues/:id/status', validateAdminStatusUpdate, handlers.updateAdminIssueStatus)
  router.patch('/issues/:id/assign', validateAdminAssign, handlers.assignAdminIssue)
  router.patch(
    '/issues/:id/resolution-evidence/:evidenceId',
    validateResolutionEvidenceReview,
    handlers.reviewAdminResolutionEvidence,
  )
  router.post(
    '/issues/:id/resolution-evidence/:evidenceId/assess',
    resolutionAssessmentRateLimit,
    validateResolutionEvidenceAssessment,
    handlers.assessAdminResolutionEvidence,
  )

  return router
}

export default createAdminRouter()

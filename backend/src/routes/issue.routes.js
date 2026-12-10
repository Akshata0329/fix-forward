import { Router } from 'express'
import {
  createIssue,
  listIssues,
  listNearbyIssues,
  getMyDashboard,
  getIssueById,
  updateIssue,
  deleteIssue,
  supportIssue,
  listIssueComments,
  addIssueComment,
  submitResolutionEvidence,
} from '../controllers/issue.controller.js'
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware.js'
import { createRateLimitMiddleware } from '../middleware/rateLimit.middleware.js'
import {
  validateCreateIssue,
  validateUpdateIssue,
  validateCommentInput,
  validateResolutionEvidenceInput,
} from '../middleware/validateIssue.js'

const router = Router()
const citizenActionKey = (req) => req.user?.id || req.ip || 'unknown'
const issueCreationRateLimit = createRateLimitMiddleware({
  windowMs: 60 * 60_000,
  maxRequests: 10,
  keyGenerator: citizenActionKey,
})
const commentRateLimit = createRateLimitMiddleware({
  windowMs: 60 * 60_000,
  maxRequests: 30,
  keyGenerator: citizenActionKey,
})
const supportRateLimit = createRateLimitMiddleware({
  windowMs: 60 * 60_000,
  maxRequests: 60,
  keyGenerator: citizenActionKey,
})
const evidenceRateLimit = createRateLimitMiddleware({
  windowMs: 60 * 60_000,
  maxRequests: 5,
  keyGenerator: citizenActionKey,
})

router.get('/', optionalAuthenticate, listIssues)
router.get('/nearby', optionalAuthenticate, listNearbyIssues)
router.get('/me/dashboard', authenticate, getMyDashboard)
router.post('/', authenticate, issueCreationRateLimit, validateCreateIssue, createIssue)

router.get('/:id', optionalAuthenticate, getIssueById)
router.patch('/:id', authenticate, validateUpdateIssue, updateIssue)
router.delete('/:id', authenticate, deleteIssue)

router.post('/:id/support', authenticate, supportRateLimit, supportIssue)
router.get('/:id/comments', listIssueComments)
router.post('/:id/comments', authenticate, commentRateLimit, validateCommentInput, addIssueComment)
router.post(
  '/:id/resolution-evidence',
  authenticate,
  evidenceRateLimit,
  validateResolutionEvidenceInput,
  submitResolutionEvidence,
)

export default router

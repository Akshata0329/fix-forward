import { Router } from 'express'
import * as defaultHandlers from '../controllers/knowledge.controller.js'
import { authenticate, authorize } from '../middleware/auth.middleware.js'
import { createRateLimitMiddleware } from '../middleware/rateLimit.middleware.js'
import { uploadCivicDocumentMiddleware } from '../middleware/knowledgeUpload.middleware.js'
import {
  validateCivicDocumentId,
  validateCivicDocumentInput,
  validateCivicQuestion,
} from '../middleware/validateKnowledge.js'

export function createKnowledgeRouter({
  authenticateMiddleware = authenticate,
  authorizationMiddleware = authorize('admin'),
  handlers = defaultHandlers,
  statusRateLimit = createRateLimitMiddleware({ windowMs: 60_000, maxRequests: 30 }),
  askRateLimit = createRateLimitMiddleware({ windowMs: 60_000, maxRequests: 8 }),
  ingestRateLimit = createRateLimitMiddleware({
    windowMs: 60 * 60_000,
    maxRequests: 5,
    keyGenerator: (req) => req.user?.id || req.ip || 'unknown',
  }),
  documentUpload = uploadCivicDocumentMiddleware,
} = {}) {
  const router = Router()
  router.get('/status', statusRateLimit, handlers.getStatus)
  router.post('/ask', askRateLimit, validateCivicQuestion, handlers.ask)
  router.get('/documents', authenticateMiddleware, authorizationMiddleware, handlers.listDocuments)
  router.post(
    '/documents',
    authenticateMiddleware,
    authorizationMiddleware,
    ingestRateLimit,
    documentUpload,
    validateCivicDocumentInput,
    handlers.ingestDocument,
  )
  router.delete(
    '/documents/:id',
    authenticateMiddleware,
    authorizationMiddleware,
    validateCivicDocumentId,
    handlers.deleteDocument,
  )
  return router
}

export default createKnowledgeRouter()

import { Router } from 'express'
import {
  analyzeIssueDraft,
  enhanceIssueDraft,
  findIssueDuplicates,
  getAiStatus,
} from '../controllers/ai.controller.js'
import { authenticate } from '../middleware/auth.middleware.js'
import {
  validateAiDraftInput,
  validateAiDuplicateLocation,
} from '../middleware/validateAi.js'

const router = Router()

router.use(authenticate)
router.get('/status', getAiStatus)
router.post('/issues/analyze', validateAiDraftInput, analyzeIssueDraft)
router.post('/issues/enhance', validateAiDraftInput, enhanceIssueDraft)
router.post(
  '/issues/duplicates',
  validateAiDraftInput,
  validateAiDuplicateLocation,
  findIssueDuplicates,
)

export default router

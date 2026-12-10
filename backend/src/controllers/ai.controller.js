import { aiIssueService } from '../services/ai/aiIssue.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export function createAiController(service = aiIssueService) {
  return {
    getStatus: asyncHandler(async (_req, res) => {
      res.status(200).json({
        success: true,
        data: service.getStatus(),
      })
    }),

    analyzeIssueDraft: asyncHandler(async (req, res) => {
      const analysis = await service.analyzeDraft(req.body)
      res.status(200).json({
        success: true,
        data: { analysis },
      })
    }),

    enhanceIssueDraft: asyncHandler(async (req, res) => {
      const enhancement = await service.enhanceDraft(req.body)
      res.status(200).json({
        success: true,
        data: { enhancement },
      })
    }),

    findIssueDuplicates: asyncHandler(async (req, res) => {
      const result = await service.findPossibleDuplicates(req.body)
      res.status(200).json({
        success: true,
        data: result,
      })
    }),
  }
}

const aiController = createAiController()

export const getAiStatus = aiController.getStatus
export const analyzeIssueDraft = aiController.analyzeIssueDraft
export const enhanceIssueDraft = aiController.enhanceIssueDraft
export const findIssueDuplicates = aiController.findIssueDuplicates

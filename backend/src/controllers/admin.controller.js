import { adminService as defaultAdminService } from '../services/admin.service.js'
import { issueService as defaultIssueService } from '../services/issue.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export function createAdminController({
  adminService = defaultAdminService,
  issueService = defaultIssueService,
} = {}) {
  return {
    getAdminOverview: asyncHandler(async (_req, res) => {
      const overview = await adminService.getOverview()
      res.status(200).json({ success: true, data: overview })
    }),

    getAdminAnalytics: asyncHandler(async (req, res) => {
      const analytics = await adminService.getAnalytics(req.query)
      res.status(200).json({ success: true, data: analytics })
    }),

    getAdminMapIssues: asyncHandler(async (req, res) => {
      const result = await adminService.getMapIssues(req.query)
      res.status(200).json({ success: true, data: result })
    }),

    getAdminActivity: asyncHandler(async (req, res) => {
      const result = await adminService.getActivity(req.query)
      res.status(200).json({ success: true, data: result })
    }),

    listAdminIssues: asyncHandler(async (req, res) => {
      const result = await issueService.listAdminIssues(req.query)
      res.status(200).json({ success: true, data: result })
    }),

    listAdminAssignees: asyncHandler(async (_req, res) => {
      const assignees = await issueService.listAssignees()
      res.status(200).json({ success: true, data: { assignees } })
    }),

    updateAdminIssueStatus: asyncHandler(async (req, res) => {
      const issue = await issueService.updateIssueStatus(req.params.id, req.body, req.user)
      res.status(200).json({
        success: true,
        message: 'Issue status updated.',
        data: { issue },
      })
    }),

    assignAdminIssue: asyncHandler(async (req, res) => {
      const issue = await issueService.assignIssue(req.params.id, req.body, req.user)
      res.status(200).json({
        success: true,
        message: 'Issue assignment updated.',
        data: { issue },
      })
    }),

    reviewAdminResolutionEvidence: asyncHandler(async (req, res) => {
      const issue = await issueService.reviewResolutionEvidence(
        req.params.id,
        req.params.evidenceId,
        req.body,
        req.user,
      )
      res.status(200).json({
        success: true,
        message: `Resolution evidence ${req.body.decision}.`,
        data: { issue },
      })
    }),

    assessAdminResolutionEvidence: asyncHandler(async (req, res) => {
      const issue = await issueService.assessResolutionEvidence(
        req.params.id,
        req.params.evidenceId,
        req.user,
      )
      res.status(200).json({
        success: true,
        message: 'Advisory resolution evidence assessment completed.',
        data: { issue },
      })
    }),
  }
}

const defaultAdminController = createAdminController()

export const {
  getAdminOverview,
  getAdminAnalytics,
  getAdminMapIssues,
  getAdminActivity,
  listAdminIssues,
  listAdminAssignees,
  updateAdminIssueStatus,
  assignAdminIssue,
  reviewAdminResolutionEvidence,
  assessAdminResolutionEvidence,
} = defaultAdminController

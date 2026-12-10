import { issueService } from '../services/issue.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const createIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.createIssue(req.body, req.user)
  res.status(201).json({
    success: true,
    message: 'Issue reported successfully.',
    data: { issue },
  })
})

export const listIssues = asyncHandler(async (req, res) => {
  const result = await issueService.listIssues(req.query, req.user || null)
  res.status(200).json({
    success: true,
    data: result,
  })
})

export const listNearbyIssues = asyncHandler(async (req, res) => {
  const result = await issueService.listNearbyIssues(req.query, req.user || null)
  res.status(200).json({
    success: true,
    data: result,
  })
})

export const getMyDashboard = asyncHandler(async (req, res) => {
  const dashboard = await issueService.getCitizenDashboard(req.user.id)
  res.status(200).json({
    success: true,
    data: dashboard,
  })
})

export const getIssueById = asyncHandler(async (req, res) => {
  const issue = await issueService.getIssueById(req.params.id, req.user || null)
  res.status(200).json({
    success: true,
    data: { issue },
  })
})

export const updateIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.updateIssue(req.params.id, req.body, req.user)
  res.status(200).json({
    success: true,
    message: 'Issue updated successfully.',
    data: { issue },
  })
})

export const deleteIssue = asyncHandler(async (req, res) => {
  const result = await issueService.deleteIssue(req.params.id, req.user)
  res.status(200).json({
    success: true,
    message: 'Issue deleted successfully.',
    data: result,
  })
})

export const supportIssue = asyncHandler(async (req, res) => {
  const issue = await issueService.supportIssue(req.params.id, req.user.id)
  res.status(200).json({
    success: true,
    message: 'Support recorded.',
    data: { issue },
  })
})

export const listIssueComments = asyncHandler(async (req, res) => {
  const comments = await issueService.listComments(req.params.id)
  res.status(200).json({
    success: true,
    data: { comments },
  })
})

export const addIssueComment = asyncHandler(async (req, res) => {
  const comment = await issueService.addComment(req.params.id, req.body, req.user)
  res.status(201).json({
    success: true,
    message: 'Comment added.',
    data: { comment },
  })
})

export const submitResolutionEvidence = asyncHandler(async (req, res) => {
  const issue = await issueService.submitResolutionEvidence(req.params.id, req.body, req.user)
  res.status(201).json({
    success: true,
    message: 'Resolution evidence submitted for administrator review.',
    data: { issue },
  })
})

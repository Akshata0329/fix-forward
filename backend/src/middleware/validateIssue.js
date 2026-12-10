import ApiError from '../utils/ApiError.js'
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from '../models/Issue.js'

function isValidCoordinates(coords) {
  return (
    Array.isArray(coords) &&
    coords.length === 2 &&
    Number.isFinite(Number(coords[0])) &&
    Number.isFinite(Number(coords[1])) &&
    Number(coords[0]) >= -180 &&
    Number(coords[0]) <= 180 &&
    Number(coords[1]) >= -90 &&
    Number(coords[1]) <= 90
  )
}

function isValidImageList(images) {
  if (!Array.isArray(images) || images.length > 4) {
    return false
  }
  return images.every(
    (img) =>
      img &&
      typeof img === 'object' &&
      typeof img.url === 'string' &&
      /^https?:\/\/.+/.test(img.url.trim()),
  )
}

export function validateCreateIssue(req, _res, next) {
  const { title, description, category, address, priority, location, images } = req.body || {}
  const errors = []

  if (typeof title !== 'string' || title.trim().length < 5 || title.trim().length > 140) {
    errors.push('Title must be between 5 and 140 characters.')
  }

  if (
    typeof description !== 'string' ||
    description.trim().length < 15 ||
    description.trim().length > 3000
  ) {
    errors.push('Description must be between 15 and 3000 characters.')
  }

  if (!ISSUE_CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${ISSUE_CATEGORIES.join(', ')}.`)
  }

  if (typeof address !== 'string' || address.trim().length < 3 || address.trim().length > 240) {
    errors.push('Address must be between 3 and 240 characters.')
  }

  if (priority !== undefined && !ISSUE_PRIORITIES.includes(priority)) {
    errors.push(`Priority must be one of: ${ISSUE_PRIORITIES.join(', ')}.`)
  }

  if (location !== undefined && location !== null) {
    if (location.type && location.type !== 'Point') {
      errors.push('Location type must be GeoJSON Point.')
    }
    if (!isValidCoordinates(location.coordinates)) {
      errors.push('Location coordinates must be [longitude, latitude] within valid bounds.')
    }
  }

  if (images !== undefined && !isValidImageList(images)) {
    errors.push('Images must be an array of up to 4 objects with valid http(s) URLs.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid issue input.', errors))
  }

  return next()
}

export function validateUpdateIssue(req, _res, next) {
  const { title, description, category, address, priority, location } = req.body || {}
  const errors = []

  const hasEditableField = [title, description, category, address, priority, location].some(
    (v) => v !== undefined,
  )
  if (!hasEditableField) {
    return next(new ApiError(400, 'Provide at least one editable issue field to update.'))
  }

  if (title !== undefined && (typeof title !== 'string' || title.trim().length < 5 || title.trim().length > 140)) {
    errors.push('Title must be between 5 and 140 characters.')
  }

  if (
    description !== undefined &&
    (typeof description !== 'string' || description.trim().length < 15 || description.trim().length > 3000)
  ) {
    errors.push('Description must be between 15 and 3000 characters.')
  }

  if (category !== undefined && !ISSUE_CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${ISSUE_CATEGORIES.join(', ')}.`)
  }

  if (address !== undefined && (typeof address !== 'string' || address.trim().length < 3 || address.trim().length > 240)) {
    errors.push('Address must be between 3 and 240 characters.')
  }

  if (priority !== undefined && !ISSUE_PRIORITIES.includes(priority)) {
    errors.push(`Priority must be one of: ${ISSUE_PRIORITIES.join(', ')}.`)
  }

  if (location !== undefined && location !== null && !isValidCoordinates(location.coordinates)) {
    errors.push('Location coordinates must be [longitude, latitude] within valid bounds.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid issue update input.', errors))
  }

  return next()
}

export function validateCommentInput(req, _res, next) {
  const { body } = req.body || {}
  if (typeof body !== 'string' || body.trim().length < 1 || body.trim().length > 1500) {
    return next(new ApiError(400, 'Comment body must be between 1 and 1500 characters.'))
  }
  return next()
}

export function validateResolutionEvidenceInput(req, _res, next) {
  const { images, note = '' } = req.body || {}
  const errors = []

  if (
    !Array.isArray(images) ||
    images.length < 1 ||
    images.length > 4 ||
    !images.every((image) =>
      image &&
      typeof image === 'object' &&
      typeof image.url === 'string' &&
      /^https?:\/\/.+/.test(image.url.trim()) &&
      (image.publicId === undefined || typeof image.publicId === 'string'),
    )
  ) {
    errors.push('Evidence must include 1 to 4 uploaded images with valid http(s) URLs.')
  }

  if (typeof note !== 'string' || note.trim().length > 500) {
    errors.push('Evidence note must be a string up to 500 characters.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid resolution evidence.', errors))
  }

  return next()
}

export function validateResolutionEvidenceReview(req, _res, next) {
  const { decision, note = '' } = req.body || {}
  const errors = []

  if (!/^[a-f\d]{24}$/i.test(req.params.evidenceId || '')) {
    errors.push('Evidence ID must be a valid identifier.')
  }
  if (!['approved', 'rejected'].includes(decision)) {
    errors.push('Decision must be approved or rejected.')
  }
  if (typeof note !== 'string' || note.trim().length > 500) {
    errors.push('Review note must be a string up to 500 characters.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid resolution evidence review.', errors))
  }

  return next()
}

export function validateResolutionEvidenceAssessment(req, _res, next) {
  const errors = []
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    errors.push('Issue ID must be a valid identifier.')
  }
  if (!/^[a-f\d]{24}$/i.test(req.params.evidenceId || '')) {
    errors.push('Evidence ID must be a valid identifier.')
  }
  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid resolution evidence assessment request.', errors))
  }
  return next()
}

export function validateAdminStatusUpdate(req, _res, next) {
  const { status, priority, note } = req.body || {}
  const errors = []

  if (!ISSUE_STATUSES.includes(status)) {
    errors.push(`Status must be one of: ${ISSUE_STATUSES.join(', ')}.`)
  }

  if (priority !== undefined && !ISSUE_PRIORITIES.includes(priority)) {
    errors.push(`Priority must be one of: ${ISSUE_PRIORITIES.join(', ')}.`)
  }

  if (note !== undefined && (typeof note !== 'string' || note.trim().length > 500)) {
    errors.push('Note must be a string up to 500 characters.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid status update input.', errors))
  }

  return next()
}

export function validateAdminAssign(req, _res, next) {
  const { assignedTo, department, note } = req.body || {}
  const errors = []

  if (assignedTo === undefined && department === undefined) {
    errors.push('Provide assignedTo or department to update assignment.')
  }

  if (assignedTo !== undefined && assignedTo !== null && typeof assignedTo !== 'string') {
    errors.push('assignedTo must be a valid user id string or null.')
  }

  if (department !== undefined && (typeof department !== 'string' || department.trim().length > 100)) {
    errors.push('Department must be a string up to 100 characters.')
  }

  if (note !== undefined && (typeof note !== 'string' || note.trim().length > 500)) {
    errors.push('Note must be a string up to 500 characters.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid assignment input.', errors))
  }

  return next()
}

import mongoose from 'mongoose'
import ApiError from '../utils/ApiError.js'

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

export function validateCivicQuestion(req, _res, next) {
  const { question, messages = [] } = req.body || {}
  const errors = []
  if (typeof question !== 'string' || question.trim().length < 5 || question.trim().length > 1200) {
    errors.push('Question must contain 5 to 1,200 characters.')
  }
  if (!Array.isArray(messages) || messages.length > 6) {
    errors.push('Conversation context may contain at most 6 messages.')
  } else {
    for (const message of messages) {
      if (
        !message ||
        !['user', 'assistant'].includes(message.role) ||
        typeof message.content !== 'string' ||
        message.content.trim().length === 0 ||
        message.content.length > 1200
      ) {
        errors.push('Conversation messages must contain a user or assistant role and 1 to 1,200 characters.')
        break
      }
    }
  }
  if (errors.length > 0) return next(new ApiError(400, 'Invalid Civic Assistant request.', errors))
  req.body.question = question.trim()
  req.body.messages = messages.map(({ role, content }) => ({ role, content: content.trim() }))
  return next()
}

export function validateCivicDocumentInput(req, _res, next) {
  const { title, sourceUrl, publishToCitizens, verifiedOfficial } = req.body || {}
  const errors = []
  if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 200) {
    errors.push('Document title must contain 3 to 200 characters.')
  }
  if (typeof sourceUrl !== 'string' || sourceUrl.trim().length > 2048 || !isHttpUrl(sourceUrl.trim())) {
    errors.push('A valid HTTP or HTTPS source URL is required.')
  }
  if (publishToCitizens !== 'true') {
    errors.push('Confirm that the document is suitable for public civic guidance.')
  }
  if (verifiedOfficial !== undefined && !['true', 'false'].includes(verifiedOfficial)) {
    errors.push('The official-source verification value is invalid.')
  }
  if (!req.file) errors.push('Select one civic document to upload.')
  if (errors.length > 0) return next(new ApiError(400, 'Invalid civic document submission.', errors))

  req.civicDocumentInput = {
    title: title.trim(),
    sourceUrl: sourceUrl.trim(),
    publishToCitizens: true,
    verifiedOfficial: verifiedOfficial === 'true',
  }
  return next()
}

export function validateCivicDocumentId(req, _res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new ApiError(400, 'Invalid civic knowledge document ID.'))
  }
  return next()
}

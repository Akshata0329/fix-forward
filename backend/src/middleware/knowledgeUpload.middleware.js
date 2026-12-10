import multer from 'multer'
import ApiError from '../utils/ApiError.js'
import { MAX_KNOWLEDGE_FILE_BYTES } from '../services/knowledge/documentExtraction.js'

const ALLOWED_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_KNOWLEDGE_FILE_BYTES,
    files: 1,
    fields: 6,
    parts: 7,
    fieldNameSize: 100,
    fieldSize: 4096,
  },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_DOCUMENT_TYPES.has(file.mimetype)) {
      return callback(new ApiError(400, 'Only PDF, plain text, or Markdown documents are supported.'))
    }
    return callback(null, true)
  },
})

export function uploadCivicDocumentMiddleware(req, res, next) {
  upload.single('document')(req, res, (error) => {
    if (!error) return next()
    if (error instanceof ApiError) return next(error)
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Civic documents must be 10 MB or smaller.'))
      }
      return next(new ApiError(400, 'Document upload request is invalid.'))
    }
    return next(error)
  })
}

import multer from 'multer'
import ApiError from '../utils/ApiError.js'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_FILE_SIZE_BYTES,
  MAX_IMAGES_PER_UPLOAD,
} from '../utils/imageValidation.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: MAX_IMAGES_PER_UPLOAD,
    fields: 0,
    parts: MAX_IMAGES_PER_UPLOAD,
    fieldNameSize: 100,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          'Unsupported image type. Allowed types: JPEG, PNG, WEBP, GIF.',
        ),
      )
    }
    return cb(null, true)
  },
})

/**
 * Express middleware handling up to 4 image files in the "images" field
 * and normalizing Multer errors into operational ApiErrors.
 */
export function uploadIssueImagesMiddleware(req, res, next) {
  const handler = upload.array('images', MAX_IMAGES_PER_UPLOAD)

  handler(req, res, (err) => {
    if (!err) return next()

    if (err instanceof ApiError) {
      return next(err)
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Each image must be 5 MB or smaller.'))
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return next(new ApiError(400, `Maximum ${MAX_IMAGES_PER_UPLOAD} images allowed per upload.`))
      }
      return next(new ApiError(400, 'Upload request is invalid.'))
    }

    return next(err)
  })
}

import ApiError from './ApiError.js'

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_IMAGES_PER_UPLOAD = 4

function hasExpectedSignature(file) {
  const buffer = file.buffer
  switch (file.mimetype) {
    case 'image/jpeg':
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
    case 'image/png':
      return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    case 'image/webp':
      return buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
    case 'image/gif':
      return buffer.length >= 6 &&
        ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))
    default:
      return false
  }
}

export function validateImageFile(file) {
  if (!file) {
    return 'Empty file payload.'
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
    return 'Unsupported image type. Allowed types: JPEG, PNG, WEBP, GIF.'
  }

  if (typeof file.size !== 'number' || file.size <= 0) {
    return 'Image file is empty.'
  }

  if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    return 'Each image must be 5 MB or smaller.'
  }

  if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    return 'Image file has no readable data.'
  }

  if (!hasExpectedSignature(file)) {
    return 'Image content does not match its declared type.'
  }

  return null
}

export function validateImageFiles(files) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new ApiError(400, 'Please attach at least one image file to upload.')
  }

  if (files.length > MAX_IMAGES_PER_UPLOAD) {
    throw new ApiError(400, `You can upload up to ${MAX_IMAGES_PER_UPLOAD} images per request.`)
  }

  const errors = files
    .map((file) => validateImageFile(file))
    .filter(Boolean)

  if (errors.length > 0) {
    throw new ApiError(400, 'Image validation failed.', errors)
  }
}

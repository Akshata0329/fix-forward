import { v2 as cloudinary } from 'cloudinary'
import { env } from './env.js'
import ApiError from '../utils/ApiError.js'

export function isCloudinaryConfigured(config = env.cloudinary) {
  return Boolean(config?.cloudName && config?.apiKey && config?.apiSecret)
}

/**
 * Configures and returns the Cloudinary v2 client when credentials are present.
 * Throws an explicit 503 configuration error if credentials are missing.
 */
export function getCloudinaryClient(config = env.cloudinary) {
  if (!isCloudinaryConfigured(config)) {
    throw new ApiError(
      503,
      'Image upload is unavailable: Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not configured.',
    )
  }

  cloudinary.config({
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true,
  })

  return cloudinary
}

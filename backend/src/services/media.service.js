import { getCloudinaryClient, isCloudinaryConfigured } from '../config/cloudinary.js'
import { validateImageFiles } from '../utils/imageValidation.js'
import ApiError from '../utils/ApiError.js'

const CLOUDINARY_UPLOAD_TIMEOUT_MS = 60000

function uploadSingleBuffer(client, file, folder) {
  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        timeout: CLOUDINARY_UPLOAD_TIMEOUT_MS,
      },
      (error, result) => {
        if (error) {
        return reject(new ApiError(502, 'Cloudinary upload failed. Please try again later.'))
        }
        if (!result?.secure_url || !result?.public_id) {
          return reject(new ApiError(502, 'Cloudinary did not return a valid image URL and public ID.'))
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          caption: '',
        })
      },
    )

    stream.end(file.buffer)
  })
}

/**
 * Creates a media service with injectable Cloudinary client provider
 * so upload/delete workflows can be tested cleanly without live credentials.
 */
export function createMediaService({
  getClient = getCloudinaryClient,
  isConfigured = isCloudinaryConfigured,
} = {}) {
  return {
    async uploadIssueImages(files, { folder = 'fixforward/issues' } = {}) {
      validateImageFiles(files)

      if (!isConfigured()) {
        throw new ApiError(
          503,
          'Image upload is unavailable: Cloudinary credentials are not configured.',
        )
      }

      const client = getClient()
      const uploaded = []

      try {
        for (const file of files) {
          const asset = await uploadSingleBuffer(client, file, folder)
          uploaded.push(asset)
        }
        return uploaded
      } catch (error) {
        // Roll back already-uploaded files in this batch if a later upload fails
        await Promise.allSettled(
          uploaded.map((item) => client.uploader.destroy(item.publicId)),
        )
        throw error instanceof ApiError
          ? error
          : new ApiError(502, 'Image upload failed. Please try again later.')
      }
    },

    async deleteImages(publicIds = []) {
      const ids = publicIds.filter((id) => typeof id === 'string' && id.trim().length > 0)
      if (ids.length === 0 || !isConfigured()) {
        return { deletedCount: 0, skipped: !isConfigured() }
      }

      const client = getClient()
      const results = await Promise.allSettled(
        ids.map((publicId) => client.uploader.destroy(publicId)),
      )
      const deletedCount = results.filter((r) => r.status === 'fulfilled').length
      return { deletedCount, skipped: false }
    },
  }
}

export const mediaService = createMediaService()

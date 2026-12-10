import { apiRequest } from './apiClient'

/**
 * Uploads 1-4 validated image files to the backend Cloudinary endpoint.
 */
export async function uploadIssueImages(files) {
  const formData = new FormData()
  for (const file of files) {
    formData.append('images', file)
  }

  return apiRequest('/api/media/upload', {
    method: 'POST',
    body: formData,
  })
}

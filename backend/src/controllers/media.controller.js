import { mediaService } from '../services/media.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const uploadIssueMedia = asyncHandler(async (req, res) => {
  const images = await mediaService.uploadIssueImages(req.files)

  res.status(201).json({
    success: true,
    message: `${images.length} image${images.length === 1 ? '' : 's'} uploaded successfully.`,
    data: { images },
  })
})

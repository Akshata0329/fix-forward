import ApiError from '../../utils/ApiError.js'

export function cosineSimilarity(vectorA, vectorB) {
  if (
    !Array.isArray(vectorA) ||
    !Array.isArray(vectorB) ||
    vectorA.length === 0 ||
    vectorA.length !== vectorB.length
  ) {
    throw new ApiError(502, 'Knowledge embeddings are incompatible with the configured model.')
  }

  let dotProduct = 0
  let magnitudeA = 0
  let magnitudeB = 0
  for (let index = 0; index < vectorA.length; index += 1) {
    if (!Number.isFinite(vectorA[index]) || !Number.isFinite(vectorB[index])) {
      throw new ApiError(502, 'Knowledge embeddings contain invalid values.')
    }
    dotProduct += vectorA[index] * vectorB[index]
    magnitudeA += vectorA[index] ** 2
    magnitudeB += vectorB[index] ** 2
  }
  if (!Number.isFinite(dotProduct) || !Number.isFinite(magnitudeA) || !Number.isFinite(magnitudeB)) {
    throw new ApiError(502, 'Knowledge embeddings exceed supported numeric limits.')
  }
  if (magnitudeA === 0 || magnitudeB === 0) {
    throw new ApiError(502, 'Knowledge embeddings contain a zero-length vector.')
  }
  return Math.max(0, Math.min(1, dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB))))
}

import { cosineSimilarity } from './vectorMath.js'

export function createInMemoryVectorSearchRepository(entries = []) {
  return {
    async search(queryVector, { limit = 5, minimumScore = 0.35 } = {}) {
      return entries
        .map((entry) => ({
          ...entry,
          score: cosineSimilarity(queryVector, entry.vector),
        }))
        .filter((entry) => entry.score >= minimumScore)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
    },
  }
}

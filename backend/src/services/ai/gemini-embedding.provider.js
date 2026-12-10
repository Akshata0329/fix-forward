import { env } from '../../config/env.js'
import ApiError from '../../utils/ApiError.js'

const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001'
const EMBEDDING_DIMENSIONS = 1536
const EMBEDDING_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_EMBEDDING_MODEL}:embedContent`
const REQUEST_TIMEOUT_MS = 20000
const MAX_CONCURRENT_REQUESTS = 4
const EMBEDDING_TASK_TYPES = new Set([
  'RETRIEVAL_DOCUMENT',
  'RETRIEVAL_QUERY',
])

function getApplicationErrorStatus(upstreamStatus) {
  if (upstreamStatus === 400) return 400
  if (upstreamStatus === 429) return 503
  if (upstreamStatus === 401 || upstreamStatus === 403 || upstreamStatus >= 500) return 502
  return upstreamStatus
}

function getApiError(response) {
  if (response.status === 401) {
    return new ApiError(502, 'Gemini embeddings could not authenticate. Check the backend credential configuration.')
  }
  if (response.status === 403) {
    return new ApiError(502, 'Gemini embeddings are not authorized for this project or model.')
  }
  if (response.status === 429) {
    return new ApiError(503, 'Gemini embeddings are rate-limited. Please try again shortly.')
  }
  if (response.status === 400) {
    return new ApiError(400, 'Gemini rejected the embedding request.')
  }
  return new ApiError(
    getApplicationErrorStatus(response.status),
    'Gemini embeddings could not complete this request.',
  )
}

export function createGeminiEmbeddingProvider({
  apiKey = env.ai.geminiApiKey,
  fetchImpl = globalThis.fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  async function embedContent(text, taskType) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    timeout.unref?.()

    let response
    let payload
    try {
      response = await fetchImpl(EMBEDDING_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          model: `models/${GEMINI_EMBEDDING_MODEL}`,
          content: { parts: [{ text }] },
          taskType,
          outputDimensionality: EMBEDDING_DIMENSIONS,
        }),
        signal: controller.signal,
      })

      if (!response.ok) throw getApiError(response)
      try {
        payload = await response.json()
      } catch {
        throw new ApiError(502, 'Gemini returned an unreadable embedding response.')
      }
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (error?.name === 'AbortError') {
        throw new ApiError(504, 'Gemini embeddings took too long to respond. Please try again.')
      }
      throw new ApiError(502, 'Gemini embeddings could not be reached. Please try again later.')
    } finally {
      clearTimeout(timeout)
    }

    const vector = payload?.embedding?.values
    if (
      !Array.isArray(vector) ||
      vector.length !== EMBEDDING_DIMENSIONS ||
      !vector.every(Number.isFinite)
    ) {
      throw new ApiError(502, 'Gemini returned an invalid embedding vector.')
    }
    return vector
  }

  return {
    providerName: 'Gemini',
    embeddingModel: GEMINI_EMBEDDING_MODEL,
    embeddingDimensions: EMBEDDING_DIMENSIONS,
    isConfigured() {
      return Boolean(apiKey)
    },
    async embedTexts(texts, { taskTypes } = {}) {
      if (!apiKey) {
        throw new ApiError(503, 'Gemini embeddings are unavailable. Configure GEMINI_API_KEY on the backend.')
      }
      if (typeof fetchImpl !== 'function') {
        throw new ApiError(503, 'Gemini embeddings require a Node.js runtime with built-in fetch support.')
      }
      if (!Array.isArray(texts) || texts.length === 0 || !texts.every(
        (text) => typeof text === 'string' && text.trim().length > 0,
      )) {
        throw new TypeError('Embedding input must be a non-empty array of non-empty strings.')
      }

      const selectedTaskTypes = taskTypes || texts.map(() => 'RETRIEVAL_DOCUMENT')
      if (
        !Array.isArray(selectedTaskTypes) ||
        selectedTaskTypes.length !== texts.length ||
        !selectedTaskTypes.every((taskType) => EMBEDDING_TASK_TYPES.has(taskType))
      ) {
        throw new TypeError('Embedding task types must match the input count and use a supported retrieval task.')
      }

      const vectors = []
      for (let offset = 0; offset < texts.length; offset += MAX_CONCURRENT_REQUESTS) {
        const batch = texts.slice(offset, offset + MAX_CONCURRENT_REQUESTS)
        const batchTaskTypes = selectedTaskTypes.slice(offset, offset + MAX_CONCURRENT_REQUESTS)
        const batchVectors = await Promise.all(
          batch.map((text, index) => embedContent(text, batchTaskTypes[index])),
        )
        vectors.push(...batchVectors)
      }
      return vectors
    },
  }
}

export const geminiEmbeddingProvider = createGeminiEmbeddingProvider()

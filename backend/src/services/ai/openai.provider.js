import { env } from '../../config/env.js'
import ApiError from '../../utils/ApiError.js'

const REQUEST_TIMEOUT_MS = 20000

export function createOpenAiProvider({
  apiKey = env.ai.openAiApiKey,
  baseUrl = env.ai.openAiBaseUrl,
  chatModel = env.ai.openAiChatModel,
  embeddingModel = env.ai.openAiEmbeddingModel,
  imageAnalysisEnabled = env.ai.imageAnalysisEnabled,
  fetchImpl = globalThis.fetch,
} = {}) {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '')

  async function request(path, body) {
    if (!apiKey) {
      throw new ApiError(503, 'AI assistance is unavailable. Configure OPENAI_API_KEY on the backend.')
    }
    if (typeof fetchImpl !== 'function') {
      throw new ApiError(503, 'AI assistance requires a Node.js runtime with built-in fetch support.')
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    timeout.unref?.()

    let response
    try {
      response = await fetchImpl(`${normalizedBaseUrl}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new ApiError(504, 'The AI provider took too long to respond. Please try again.')
      }
      throw new ApiError(502, 'The AI provider could not be reached. Please try again later.')
    } finally {
      clearTimeout(timeout)
    }

    let payload
    try {
      payload = await response.json()
    } catch {
      throw new ApiError(502, 'The AI provider returned an unreadable response.')
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new ApiError(503, 'The AI provider is rate-limited. Please try again shortly.')
      }
      throw new ApiError(502, 'The AI provider could not complete this request.')
    }

    return payload
  }

  return {
    providerName: 'OpenAI',
    embeddingModel,
    supportsImageAnalysis() {
      return Boolean(imageAnalysisEnabled)
    },
    isConfigured() {
      return Boolean(apiKey)
    },
    async generateJson({ systemPrompt, userPrompt, imageUrls = [], maxTokens = 1000 }) {
      if (imageUrls.length > 0 && !imageAnalysisEnabled) {
        throw new ApiError(400, 'Image analysis is disabled for the configured AI provider.')
      }
      const userContent = imageUrls.length > 0
        ? [
            { type: 'text', text: userPrompt },
            ...imageUrls.map((url) => ({
              type: 'image_url',
              image_url: { url, detail: 'low' },
            })),
          ]
        : userPrompt
      const payload = await request('/chat/completions', {
        model: chatModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
        response_format: { type: 'json_object' },
        max_tokens: maxTokens,
        temperature: 0.2,
      })

      const content = payload?.choices?.[0]?.message?.content
      if (typeof content !== 'string') {
        throw new ApiError(502, 'The AI provider returned an incomplete structured response.')
      }
      try {
        return JSON.parse(content)
      } catch {
        throw new ApiError(502, 'The AI provider returned invalid structured output.')
      }
    },
    async embedTexts(texts) {
      if (!Array.isArray(texts) || texts.length === 0 || !texts.every((text) => typeof text === 'string')) {
        throw new TypeError('Embedding input must be a non-empty array of strings.')
      }

      const payload = await request('/embeddings', {
        model: embeddingModel,
        input: texts,
      })
      const rows = Array.isArray(payload?.data) ? [...payload.data] : []
      rows.sort((a, b) => a.index - b.index)
      const vectors = rows.map((row) => row.embedding)

      if (
        vectors.length !== texts.length ||
        vectors.some((vector) => !Array.isArray(vector) || vector.length === 0 || !vector.every(Number.isFinite))
      ) {
        throw new ApiError(502, 'The AI provider returned invalid embeddings.')
      }

      return vectors
    },
  }
}

export const openAiProvider = createOpenAiProvider()

import { env } from '../../config/env.js'
import ApiError from '../../utils/ApiError.js'
import { geminiProvider } from './gemini.provider.js'
import { geminiEmbeddingProvider } from './gemini-embedding.provider.js'
import { openAiProvider } from './openai.provider.js'

export function createAiProvider({
  providerName = env.ai.provider,
  embeddingProviderName = env.ai.embeddingProvider,
  openAi = openAiProvider,
  gemini = geminiProvider,
  geminiEmbedding = geminiEmbeddingProvider,
} = {}) {
  const generationProvider = providerName === 'openai'
    ? openAi
    : providerName === 'gemini'
      ? gemini
      : null
  if (!generationProvider) {
    throw new Error(`Unsupported AI provider "${providerName}".`)
  }

  const embeddingProvider = embeddingProviderName === 'openai'
    ? openAi
    : embeddingProviderName === 'gemini'
      ? geminiEmbedding
      : null
  if (!embeddingProvider) {
    throw new Error(`Unsupported AI embedding provider "${embeddingProviderName}".`)
  }
  if (generationProvider === openAi && embeddingProvider === openAi) return openAi

  return {
    ...generationProvider,
    embeddingModel: embeddingProvider.embeddingModel,
    isEmbeddingConfigured() {
      return embeddingProvider.isConfigured()
    },
    async embedTexts(texts, options) {
      if (!embeddingProvider.isConfigured()) {
        const apiKeyName = embeddingProviderName === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY'
        throw new ApiError(503, `AI embeddings are unavailable. Configure ${apiKeyName} on the backend.`)
      }
      return embeddingProvider.embedTexts(texts, options)
    },
  }
}

export const aiProvider = createAiProvider()

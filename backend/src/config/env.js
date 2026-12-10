import dotenv from 'dotenv'

dotenv.config()

const VALID_ENVS = ['development', 'test', 'production']
const AI_PROVIDERS = ['openai', 'gemini']

function parsePort(rawPort) {
  if (!rawPort) return 5000
  const parsed = Number(rawPort)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${rawPort}"`)
  }
  return parsed
}

function parseFrontendOrigins(rawOrigins) {
  if (!rawOrigins?.trim()) return ['http://localhost:5173']
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

function parseBoolean(rawValue, fallback = false) {
  if (rawValue === undefined || rawValue === '') return fallback
  if (rawValue === 'true') return true
  if (rawValue === 'false') return false
  throw new Error(`Invalid boolean environment value: "${rawValue}". Expected "true" or "false".`)
}

const nodeEnv = process.env.NODE_ENV || 'development'
if (!VALID_ENVS.includes(nodeEnv)) {
  throw new Error(`Invalid NODE_ENV "${nodeEnv}". Expected one of: ${VALID_ENVS.join(', ')}`)
}

const aiProvider = process.env.AI_PROVIDER?.trim().toLowerCase() || 'openai'
if (!AI_PROVIDERS.includes(aiProvider)) {
  throw new Error(`Invalid AI_PROVIDER "${aiProvider}". Expected one of: ${AI_PROVIDERS.join(', ')}`)
}

const aiEmbeddingProvider = process.env.AI_EMBEDDING_PROVIDER?.trim().toLowerCase() || 'openai'
if (!AI_PROVIDERS.includes(aiEmbeddingProvider)) {
  throw new Error(`Invalid AI_EMBEDDING_PROVIDER "${aiEmbeddingProvider}". Expected one of: ${AI_PROVIDERS.join(', ')}`)
}

const frontendUrl = process.env.FRONTEND_URL?.trim() || ''

export const env = {
  port: parsePort(process.env.PORT),
  nodeEnv,
  isProduction: nodeEnv === 'production',
  frontendOrigins: parseFrontendOrigins(frontendUrl),
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || '',
    apiKey: process.env.CLOUDINARY_API_KEY?.trim() || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || '',
  },
  ai: {
    provider: aiProvider,
    embeddingProvider: aiEmbeddingProvider,
    openAiApiKey: process.env.OPENAI_API_KEY?.trim() || '',
    openAiBaseUrl: process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1',
    openAiChatModel: process.env.OPENAI_CHAT_MODEL?.trim() || 'gpt-4o-mini',
    openAiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL?.trim() || 'text-embedding-3-small',
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
    geminiChatModel: process.env.GEMINI_CHAT_MODEL?.trim() || 'gemini-3.8-flash',
    imageAnalysisEnabled: parseBoolean(process.env.AI_IMAGE_ANALYSIS_ENABLED),
  },
  knowledge: {
    atlasVectorIndex: process.env.CIVIC_KNOWLEDGE_VECTOR_INDEX?.trim() || '',
  },
}

/**
 * Validates environment readiness and reports missing critical configuration.
 */
export function validateEnv() {
  const warnings = []

  if (env.isProduction) {
    if (!env.mongodbUri) {
      throw new Error('MONGODB_URI must be configured in production.')
    }
    if (!env.jwtSecret) {
      throw new Error('JWT_SECRET must be configured in production.')
    }
    if (Buffer.byteLength(env.jwtSecret, 'utf8') < 32) {
      throw new Error('JWT_SECRET must contain at least 32 bytes in production.')
    }
    if (!frontendUrl || env.frontendOrigins.length === 0) {
      throw new Error('FRONTEND_URL must be configured in production.')
    }

    const hasInvalidOrigin = env.frontendOrigins.some((origin) => {
      try {
        const parsed = new URL(origin)
        return parsed.protocol !== 'https:' || parsed.origin !== origin
      } catch {
        return true
      }
    })
    if (hasInvalidOrigin) {
      throw new Error('FRONTEND_URL must contain HTTPS origins without paths in production.')
    }
  }

  if (!env.mongodbUri) {
    warnings.push('MONGODB_URI is not set. Database connectivity will remain disconnected.')
  }

  if (!env.jwtSecret) {
    warnings.push('JWT_SECRET is not set. Authentication endpoints will reject token operations.')
  }

  if (env.ai.provider === 'openai' && !env.ai.openAiApiKey) {
    warnings.push('OPENAI_API_KEY is not set. AI issue assistance will remain unavailable.')
  }

  if (env.ai.provider === 'gemini' && !env.ai.geminiApiKey) {
    warnings.push('GEMINI_API_KEY is not set. Gemini text generation will remain unavailable.')
  }

  if (env.ai.embeddingProvider === 'openai' && !env.ai.openAiApiKey) {
    warnings.push('OPENAI_API_KEY is not set. OpenAI embedding workflows will remain unavailable.')
  }

  if (env.ai.embeddingProvider === 'gemini' && !env.ai.geminiApiKey) {
    warnings.push('GEMINI_API_KEY is not set. Gemini embedding workflows will remain unavailable.')
  }

  const cloudinaryValues = Object.values(env.cloudinary)
  if (!cloudinaryValues.every(Boolean)) {
    warnings.push('Cloudinary credentials are incomplete or not set. Image uploads will remain unavailable.')
  }

  return warnings
}

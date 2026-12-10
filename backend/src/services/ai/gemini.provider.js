import { env } from '../../config/env.js'
import ApiError from '../../utils/ApiError.js'

const REQUEST_TIMEOUT_MS = 20000

const SAFE_ERROR_CODES = new Set([
  'authentication_error',
  'context_length_exceeded',
  'insufficient_quota',
  'invalid_api_key',
  'invalid_request_error',
  'model_not_found',
  'permission_error',
  'rate_limit_exceeded',
  'rate_limit_error',
  'server_error',
  'unsupported_parameter',
  'unsupported_value',
])
const SAFE_ERROR_STATUSES = new Set([
  'BLOCKLIST',
  'DEADLINE_EXCEEDED',
  'FAILED_PRECONDITION',
  'IMAGE_SAFETY',
  'INTERNAL',
  'INVALID_ARGUMENT',
  'PROHIBITED_CONTENT',
  'NOT_FOUND',
  'PERMISSION_DENIED',
  'RECITATION',
  'RESOURCE_EXHAUSTED',
  'SAFETY',
  'SPII',
  'UNAUTHENTICATED',
  'UNAVAILABLE',
  'UNKNOWN',
])
const SAFE_ERROR_TYPES = new Set([
  'authentication_error',
  'invalid_request_error',
  'permission_error',
  'rate_limit_error',
  'server_error',
])
const SAFE_ERROR_PARAMETERS = new Set([
  'frequency_penalty',
  'max_completion_tokens',
  'max_tokens',
  'messages',
  'model',
  'presence_penalty',
  'response_format',
  'seed',
  'stop',
  'temperature',
  'tool_choice',
  'tools',
  'top_p',
])
const BLOCKED_REASONS = new Set([
  'BLOCKLIST',
  'IMAGE_SAFETY',
  'PROHIBITED_CONTENT',
  'RECITATION',
  'SAFETY',
  'SPII',
])
const GENERATION_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

function safeErrorCode(value) {
  if (Number.isInteger(value)) return value
  if (typeof value !== 'string') return null
  const identifier = value.trim().toLowerCase()
  return SAFE_ERROR_CODES.has(identifier) ? identifier : null
}

function safeErrorStatus(value) {
  if (typeof value !== 'string') return null
  const identifier = value.trim().toUpperCase()
  return SAFE_ERROR_STATUSES.has(identifier) ? identifier : null
}

function safeErrorType(value) {
  if (typeof value !== 'string') return null
  const identifier = value.trim().toLowerCase()
  return SAFE_ERROR_TYPES.has(identifier) ? identifier : null
}

function safeErrorParameter(value) {
  if (typeof value !== 'string') return null
  const parameter = value.trim().toLowerCase()
  return SAFE_ERROR_PARAMETERS.has(parameter) ? parameter : null
}

function sanitizeUpstreamMessage(error, httpStatus, { code, status, type, param }) {
  const message = typeof error?.message === 'string' ? error.message : ''
  const diagnostic = `${code || ''} ${status || ''} ${type || ''} ${param || ''} ${message}`.toLowerCase()

  if (
    httpStatus === 401 ||
    status === 'UNAUTHENTICATED' ||
    type === 'authentication_error' ||
    code === 'invalid_api_key' ||
    /unauthenticated|invalid.?credential/i.test(diagnostic)
  ) {
    return 'Gemini could not authenticate this request. Check the backend credential configuration.'
  }
  if (
    httpStatus === 403 ||
    status === 'PERMISSION_DENIED' ||
    type === 'permission_error' ||
    /permission.?denied|forbidden/i.test(diagnostic)
  ) {
    return 'Gemini denied access to the configured project or model.'
  }
  if (
    httpStatus === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    type === 'rate_limit_error' ||
    code === 'rate_limit_exceeded' ||
    code === 'insufficient_quota' ||
    /resource.?exhausted|quota|rate.?limit/i.test(diagnostic)
  ) {
    return 'Gemini is rate-limited. Please try again shortly.'
  }
  if (
    code === 'model_not_found' ||
    (param === 'model' && /invalid|not found|not available|not supported|does not exist/i.test(message)) ||
    /model.{0,80}(not found|not available|not supported|does not exist|invalid)|(not found|not available|not supported|does not exist|invalid).{0,80}model/i.test(message)
  ) {
    return 'The configured Gemini model is unavailable or unsupported by this endpoint.'
  }
  if (
    code === 'unsupported_parameter' ||
    code === 'unsupported_value' ||
    /unsupported (?:request )?parameter|parameter.{0,40}(?:unsupported|unrecognized)|unknown parameter|unrecognized parameter/i.test(diagnostic)
  ) {
    return 'Gemini rejected an unsupported request parameter.'
  }
  if (
    status === 'INVALID_ARGUMENT' ||
    type === 'invalid_request_error' ||
    /unknown (?:field|name)|invalid (?:field|parameter)|invalid.?argument|invalid request/i.test(diagnostic)
  ) {
    return 'Gemini rejected an invalid request field or parameter.'
  }
  if (httpStatus >= 500 || /internal|unavailable/i.test(diagnostic)) {
    return 'Gemini could not complete this request because its service returned an error.'
  }
  return 'Gemini rejected this request; provider details were withheld.'
}

async function getUpstreamErrorDetails(response) {
  let payload
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  const errorObject = payload?.error && typeof payload.error === 'object'
    ? payload.error
    : null
  const error = errorObject?.error && typeof errorObject.error === 'object'
    ? errorObject.error
    : errorObject
  const normalized = {
    code: safeErrorCode(error?.code),
    status: safeErrorStatus(error?.status),
    type: safeErrorType(error?.type),
    param: safeErrorParameter(error?.param),
  }

  return {
    httpStatus: response.status,
    ...normalized,
    message: sanitizeUpstreamMessage(error, response.status, normalized),
  }
}

function getApplicationErrorStatus(upstreamStatus) {
  if (upstreamStatus === 400) return 400
  if (upstreamStatus === 429) return 503
  if (upstreamStatus === 401 || upstreamStatus === 403 || upstreamStatus >= 500) return 502
  return upstreamStatus
}

export function createGeminiProvider({
  apiKey = env.ai.geminiApiKey,
  chatModel = env.ai.geminiChatModel,
  fetchImpl = globalThis.fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  async function request(body) {
    if (!apiKey) {
      throw new ApiError(503, 'Gemini text generation is unavailable. Configure GEMINI_API_KEY on the backend.')
    }
    if (typeof fetchImpl !== 'function') {
      throw new ApiError(503, 'Gemini text generation requires a Node.js runtime with built-in fetch support.')
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    timeout.unref?.()

    let response
    try {
      response = await fetchImpl(
        `${GENERATION_ENDPOINT}/${encodeURIComponent(chatModel)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'x-goog-api-key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        },
      )

      if (!response.ok) {
        const upstream = await getUpstreamErrorDetails(response)
        throw new ApiError(
          getApplicationErrorStatus(response.status),
          upstream.message,
          { upstream },
        )
      }

      return await response.json()
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (error?.name === 'AbortError') {
        throw new ApiError(504, 'Gemini took too long to respond. Please try again.')
      }
      if (error instanceof SyntaxError) {
        throw new ApiError(502, 'Gemini returned an unreadable response.')
      }
      throw new ApiError(502, 'Gemini could not be reached. Please try again later.')
    } finally {
      clearTimeout(timeout)
    }
  }

  function blockedResponse(reason) {
    const status = typeof reason === 'string' && SAFE_ERROR_STATUSES.has(reason)
      ? reason
      : null
    return new ApiError(
      502,
      'Gemini blocked the generation request under its safety policies.',
      {
        upstream: {
          httpStatus: 200,
          code: null,
          status,
          type: null,
          param: null,
          message: 'Gemini blocked the generation request under its safety policies.',
        },
      },
    )
  }

  return {
    providerName: 'Gemini',
    supportsImageAnalysis() {
      return false
    },
    isConfigured() {
      return Boolean(apiKey)
    },
    async generateJson({ systemPrompt, userPrompt, imageUrls = [], maxTokens = 1000 }) {
      if (imageUrls.length > 0) {
        throw new ApiError(400, 'Image analysis is disabled for the Gemini provider.')
      }

      const payload = await request({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: maxTokens,
        },
      })

      const candidate = payload?.candidates?.[0]
      const promptBlockReason = payload?.promptFeedback?.blockReason
      const finishReason = candidate?.finishReason
      if (
        (typeof promptBlockReason === 'string' && promptBlockReason !== 'BLOCK_REASON_UNSPECIFIED') ||
        (typeof finishReason === 'string' && BLOCKED_REASONS.has(finishReason))
      ) {
        throw blockedResponse(promptBlockReason || finishReason)
      }
      if (!candidate) {
        throw new ApiError(502, 'Gemini returned an incomplete structured response.')
      }
      const parts = candidate.content?.parts
      const content = Array.isArray(parts)
        ? parts.map((part) => part?.text).filter((text) => typeof text === 'string').join('')
        : ''
      if (!content.trim()) {
        throw new ApiError(502, 'Gemini returned an incomplete structured response.')
      }

      try {
        const result = JSON.parse(content)
        if (!result || typeof result !== 'object' || Array.isArray(result)) {
          throw new TypeError('Expected a JSON object.')
        }
        return result
      } catch {
        throw new ApiError(502, 'Gemini returned invalid structured output.')
      }
    },
  }
}

export const geminiProvider = createGeminiProvider()

/**
 * Base API client for FixForward backend requests.
 * Reads VITE_API_BASE_URL from environment variables with no hardcoded secrets.
 */

const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, '')
const AUTH_TOKEN_KEY = 'fixforward_token'

export function getApiBaseUrl() {
  return API_BASE_URL
}

export function isApiConfigured() {
  return Boolean(API_BASE_URL)
}

export function getAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token)
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthToken() {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export async function apiRequest(endpoint, options = {}) {
  if (!API_BASE_URL) {
    const error = new Error('Backend API is not configured (VITE_API_BASE_URL is unset).')
    error.statusCode = 0
    throw error
  }

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  const { headers = {}, skipAuth = false, ...rest } = options
  const token = !skipAuth ? getAuthToken() : ''
  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData

  const response = await fetch(`${API_BASE_URL}${normalizedEndpoint}`, {
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...rest,
  })

  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null

  if (!response.ok) {
    const detailText = Array.isArray(payload?.details) && payload.details.length > 0
      ? ` ${payload.details.join(' ')}`
      : ''
    const error = new Error((payload?.message || `Request failed with status ${response.status}`) + detailText)
    error.statusCode = response.status
    error.details = payload?.details || null
    throw error
  }

  return payload
}

/**
 * Probes GET /api/health and returns both HTTP status and JSON payload,
 * allowing callers to handle degraded (503) database states explicitly.
 */
export async function checkBackendHealth() {
  if (!API_BASE_URL) {
    return {
      ok: false,
      statusCode: 0,
      data: {
        status: 'unconfigured',
        message: 'VITE_API_BASE_URL is not set.',
      },
    }
  }

  const response = await fetch(`${API_BASE_URL}/api/health`)
  const data = await response.json().catch(() => null)

  return {
    ok: response.ok,
    statusCode: response.status,
    data,
  }
}

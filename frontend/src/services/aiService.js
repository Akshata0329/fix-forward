import { apiRequest } from './apiClient'

export async function fetchAiStatus() {
  return apiRequest('/api/ai/status')
}

export async function analyzeIssueDraft(payload) {
  return apiRequest('/api/ai/issues/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function enhanceIssueDraft(payload) {
  return apiRequest('/api/ai/issues/enhance', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function findIssueDuplicates(payload) {
  return apiRequest('/api/ai/issues/duplicates', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

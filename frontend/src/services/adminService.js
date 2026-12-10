import { apiRequest } from './apiClient'

function buildQuery(params = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      search.set(key, String(value))
    }
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function fetchAdminOverview() {
  return apiRequest('/api/admin/overview')
}

export async function fetchAdminAnalytics(params = {}) {
  return apiRequest(`/api/admin/analytics${buildQuery(params)}`)
}

export async function fetchAdminMapIssues(params = {}) {
  return apiRequest(`/api/admin/map${buildQuery(params)}`)
}

export async function fetchAdminActivity(params = {}) {
  return apiRequest(`/api/admin/activity${buildQuery(params)}`)
}

export async function reviewResolutionEvidence(issueId, evidenceId, payload) {
  return apiRequest(
    `/api/admin/issues/${encodeURIComponent(issueId)}/resolution-evidence/${encodeURIComponent(evidenceId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )
}

export async function assessResolutionEvidence(issueId, evidenceId) {
  return apiRequest(
    `/api/admin/issues/${encodeURIComponent(issueId)}/resolution-evidence/${encodeURIComponent(evidenceId)}/assess`,
    { method: 'POST' },
  )
}

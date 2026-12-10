import { apiRequest } from './apiClient'

function buildQuery(params = {}) {
  const sp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      sp.set(key, String(value))
    }
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

export async function fetchIssues(params = {}) {
  return apiRequest(`/api/issues${buildQuery(params)}`)
}

export async function fetchIssueById(id) {
  return apiRequest(`/api/issues/${encodeURIComponent(id)}`)
}

export async function fetchMyDashboardIssues() {
  return apiRequest('/api/issues/me/dashboard')
}

export async function createIssue(payload) {
  return apiRequest('/api/issues', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateIssue(id, payload) {
  return apiRequest(`/api/issues/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function deleteIssue(id) {
  return apiRequest(`/api/issues/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function supportIssue(id) {
  return apiRequest(`/api/issues/${encodeURIComponent(id)}/support`, {
    method: 'POST',
  })
}

export async function fetchIssueComments(id) {
  return apiRequest(`/api/issues/${encodeURIComponent(id)}/comments`)
}

export async function addIssueComment(id, payload) {
  return apiRequest(`/api/issues/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function submitResolutionEvidence(id, payload) {
  return apiRequest(`/api/issues/${encodeURIComponent(id)}/resolution-evidence`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function fetchAdminIssues(params = {}) {
  return apiRequest(`/api/admin/issues${buildQuery(params)}`)
}

export async function fetchAdminAssignees() {
  return apiRequest('/api/admin/assignees')
}

export async function updateAdminIssueStatus(id, payload) {
  return apiRequest(`/api/admin/issues/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function assignAdminIssue(id, payload) {
  return apiRequest(`/api/admin/issues/${encodeURIComponent(id)}/assign`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

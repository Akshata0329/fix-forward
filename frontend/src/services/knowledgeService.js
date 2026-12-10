import { apiRequest } from './apiClient'

export async function fetchCivicKnowledgeStatus() {
  return apiRequest('/api/knowledge/status')
}

export async function askCivicAssistant(payload) {
  return apiRequest('/api/knowledge/ask', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function listCivicKnowledgeDocuments() {
  return apiRequest('/api/knowledge/documents')
}

export async function ingestCivicKnowledgeDocument(formData) {
  return apiRequest('/api/knowledge/documents', {
    method: 'POST',
    body: formData,
  })
}

export async function deleteCivicKnowledgeDocument(documentId) {
  return apiRequest(`/api/knowledge/documents/${encodeURIComponent(documentId)}`, {
    method: 'DELETE',
  })
}

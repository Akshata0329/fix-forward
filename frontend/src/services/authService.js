import { apiRequest } from './apiClient'

export async function registerUser({ name, email, password, neighbourhood }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ name, email, password, neighbourhood }),
  })
}

export async function loginUser({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email, password }),
  })
}

export async function fetchCurrentUser() {
  return apiRequest('/api/auth/me', {
    method: 'GET',
  })
}

export async function logoutUser() {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
  })
}

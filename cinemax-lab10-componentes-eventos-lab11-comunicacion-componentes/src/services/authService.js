import apiClient from './apiClient'
import {
  clearSession,
  getRefreshToken,
  loadSession,
  saveSession,
} from './sessionStorage'

export async function login(credentials) {
  const response = await apiClient.post('/auth/login/', credentials)
  const { access, refresh, user } = response.data

  saveSession({ access, refresh, user })
  return { user }
}

export async function logout() {
  const refresh = getRefreshToken()
  try {
    if (refresh) {
      await apiClient.post('/auth/logout/', { refresh })
    }
  } catch {
    // The local session is cleared even if the server token already expired.
  } finally {
    clearSession()
  }
}

export async function getMe() {
  const response = await apiClient.get('/auth/me/')
  return response.data
}

export { clearSession, loadSession, saveSession }

export default { login, logout, getMe }

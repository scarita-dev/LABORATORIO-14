import apiClient from './apiClient'
import { clearSession, loadSession, saveSession } from './sessionStorage'

export async function login(credentials) {
  const response = await apiClient.post('/auth/login/', credentials)
  const session = {
    token: response.data.token,
    user: response.data.user,
  }
  saveSession(session)
  return session
}

export async function logout() {
  try {
    await apiClient.post('/auth/logout/')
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

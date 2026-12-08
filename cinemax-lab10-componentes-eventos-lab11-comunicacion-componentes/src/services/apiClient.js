import axios from 'axios'
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  updateTokens,
} from './sessionStorage'

const rawBaseUrl =
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'

// Remove trailing slashes so endpoint paths never become "//".
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '')

const AUTH_ENDPOINTS = ['/auth/login/', '/auth/token/', '/auth/token/refresh/']

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
})

// Only one refresh request runs at a time, even when several API calls fail
// with 401 at once. Every waiting request reuses the same promise.
let refreshPromise = null

function isAuthEndpoint(url = '') {
  return AUTH_ENDPOINTS.some((endpoint) => url.includes(endpoint))
}

function redirectToLogin() {
  if (typeof window === 'undefined') {
    return
  }
  if (window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
}

function expireSession() {
  const hadSession = Boolean(getAccessToken() || getRefreshToken())
  clearSession()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:unauthorized'))
  }
  if (hadSession) {
    redirectToLogin()
  }
}

async function requestNewAccessToken() {
  const refresh = getRefreshToken()
  if (!refresh) {
    throw new Error('No refresh token is available.')
  }

  // Bare axios: this call must not go through the interceptors that are
  // waiting for its result.
  const { data } = await axios.post(
    `${API_BASE_URL}/auth/token/refresh/`,
    { refresh },
    { timeout: 10000 },
  )

  if (!data?.access) {
    throw new Error('The refresh response did not include an access token.')
  }

  // Rotation is enabled on the server, so a new refresh token may arrive.
  updateTokens({ access: data.access, refresh: data.refresh })
  return data.access
}

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = requestNewAccessToken().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

// Request interceptor: every call carries the current access token, except
// the authentication endpoints themselves (a stale token must never block a
// fresh login).
apiClient.interceptors.request.use((config) => {
  const accessToken = getAccessToken()
  if (accessToken && !isAuthEndpoint(config.url)) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

// Response interceptor: transparently renew an expired access token and
// retry the original request. A failed refresh ends the session.
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const status = error.response?.status

    if (
      status !== 401 ||
      !originalRequest ||
      isAuthEndpoint(originalRequest.url)
    ) {
      return Promise.reject(error)
    }

    if (originalRequest._retry) {
      expireSession()
      return Promise.reject(error)
    }

    if (!getRefreshToken()) {
      expireSession()
      return Promise.reject(error)
    }

    originalRequest._retry = true

    try {
      const accessToken = await refreshAccessToken()
      originalRequest.headers = originalRequest.headers || {}
      originalRequest.headers.Authorization = `Bearer ${accessToken}`
      return apiClient(originalRequest)
    } catch (refreshError) {
      expireSession()
      return Promise.reject(refreshError)
    }
  },
)

function collectFieldErrors(data, fieldErrors = {}) {
  Object.entries(data || {}).forEach(([field, value]) => {
    if (Array.isArray(value)) {
      fieldErrors[field] = value.join(' ')
    } else if (value && typeof value === 'object') {
      fieldErrors[field] = Object.values(value).flat().join(' ')
    } else {
      fieldErrors[field] = String(value)
    }
  })
  return fieldErrors
}

export function describeRequestError(error) {
  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      return {
        kind: 'network',
        status: null,
        message: `The API at ${API_BASE_URL} did not respond in time. Check that Django is running.`,
        fieldErrors: {},
      }
    }
    return {
      kind: 'network',
      status: null,
      message: `Cannot reach the API at ${API_BASE_URL}. Check that Django is running and that CORS allows this origin.`,
      fieldErrors: {},
    }
  }

  const { status, data } = error.response
  const fieldErrors = collectFieldErrors(data)
  const message =
    data?.detail ||
    fieldErrors.non_field_errors ||
    (status === 400
      ? 'The API rejected the submitted data. Review the highlighted fields.'
      : `The API returned an error (HTTP ${status}).`)

  return { kind: 'api', status, message, fieldErrors }
}

export default apiClient

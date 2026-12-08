/**
 * Single source of truth for the browser session.
 *
 * Tokens are never read or written from components: only the API client and
 * the auth service touch this module. ``access`` is short lived, ``refresh``
 * is used by the response interceptor to renew the session.
 */

export const ACCESS_TOKEN_KEY = 'ecommerce:access'
export const REFRESH_TOKEN_KEY = 'ecommerce:refresh'
export const USER_STORAGE_KEY = 'ecommerce:user'

// Token issued by Lab 14. It is removed on the next load because the server
// now expects signed JWT access tokens.
const LEGACY_TOKEN_KEY = 'ecommerce:token'

function readStoredValue(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStoredValue(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage unavailable: the session still lives in React state.
  }
}

function removeStoredValue(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing to clean up.
  }
}

export function getAccessToken() {
  return readStoredValue(ACCESS_TOKEN_KEY)
}

export function getRefreshToken() {
  return readStoredValue(REFRESH_TOKEN_KEY)
}

export function getStoredUser() {
  const rawUser = readStoredValue(USER_STORAGE_KEY)
  if (!rawUser) {
    return null
  }

  try {
    return JSON.parse(rawUser)
  } catch {
    return null
  }
}

export function loadSession() {
  const user = getStoredUser()
  const hasToken = Boolean(getAccessToken() || getRefreshToken())

  if (!user || !hasToken) {
    return null
  }

  return { user }
}

export function saveSession({ access, refresh, user }) {
  if (access) {
    writeStoredValue(ACCESS_TOKEN_KEY, access)
  }
  if (refresh) {
    writeStoredValue(REFRESH_TOKEN_KEY, refresh)
  }
  if (user) {
    writeStoredValue(USER_STORAGE_KEY, JSON.stringify(user))
  }
  removeStoredValue(LEGACY_TOKEN_KEY)
}

export function updateTokens({ access, refresh } = {}) {
  if (access) {
    writeStoredValue(ACCESS_TOKEN_KEY, access)
  }
  if (refresh) {
    writeStoredValue(REFRESH_TOKEN_KEY, refresh)
  }
}

export function clearSession() {
  removeStoredValue(ACCESS_TOKEN_KEY)
  removeStoredValue(REFRESH_TOKEN_KEY)
  removeStoredValue(USER_STORAGE_KEY)
  removeStoredValue(LEGACY_TOKEN_KEY)
}

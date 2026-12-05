export const TOKEN_STORAGE_KEY = 'ecommerce:token'
export const USER_STORAGE_KEY = 'ecommerce:user'

function readStoredValue(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function getStoredToken() {
  return readStoredValue(TOKEN_STORAGE_KEY)
}

export function loadSession() {
  const token = getStoredToken()
  const rawUser = readStoredValue(USER_STORAGE_KEY)

  if (!token || !rawUser) {
    return null
  }

  try {
    const user = JSON.parse(rawUser)
    return user ? { token, user } : null
  } catch {
    return null
  }
}

export function saveSession({ token, user }) {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
  } catch {
    // Storage unavailable: the session still lives in React state.
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
  } catch {
    // Nothing to clean up.
  }
}

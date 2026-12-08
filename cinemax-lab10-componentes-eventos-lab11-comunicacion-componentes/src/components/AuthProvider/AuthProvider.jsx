import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from '../../context/authContext'
import * as authService from '../../services/authService'
import { getAccessToken, getRefreshToken } from '../../services/sessionStorage'

function AuthProvider({ children }) {
  // The session only keeps the public user profile. Both tokens stay inside
  // the sessionStorage module and are never exposed to components.
  const [session, setSession] = useState(authService.loadSession)

  // Validate the stored session once on startup. A 401 is renewed by the
  // API client interceptor, or ends the session if the refresh also fails.
  useEffect(() => {
    if (!session) {
      return undefined
    }

    let cancelled = false
    authService
      .getMe()
      .then((user) => {
        if (cancelled) {
          return
        }
        setSession((current) => (current ? { user } : current))
        authService.saveSession({ user })
      })
      .catch(() => {
        // The apiClient interceptor handles expired or missing sessions.
      })

    return () => {
      cancelled = true
    }
    // The session is validated only when the provider mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => setSession(null)
    const handleStorage = () => setSession(authService.loadSession())

    window.addEventListener('auth:unauthorized', handleUnauthorized)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const signIn = useCallback(async (credentials) => {
    const nextSession = await authService.login(credentials)
    setSession(nextSession)
    return nextSession
  }, [])

  const signOut = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      setSession(null)
    }
  }, [])

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: Boolean(
        session?.user && (getAccessToken() || getRefreshToken()),
      ),
      signIn,
      signOut,
    }),
    [session, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider

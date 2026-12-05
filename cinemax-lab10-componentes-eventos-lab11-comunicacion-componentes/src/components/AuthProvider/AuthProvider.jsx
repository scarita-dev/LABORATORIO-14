import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from '../../context/authContext'
import * as authService from '../../services/authService'
import { loadSession, saveSession } from '../../services/sessionStorage'

function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession)

  // Validate the stored token once on startup. This is the only identity
  // request: the rest of the screens read the user from this context.
  useEffect(() => {
    if (!session?.token) {
      return undefined
    }

    let cancelled = false
    authService
      .getMe()
      .then((user) => {
        if (cancelled) {
          return
        }
        setSession((current) => {
          if (!current) {
            return current
          }
          const next = { token: current.token, user }
          saveSession(next)
          return next
        })
      })
      .catch(() => {
        // A 401 is handled by the apiClient interceptor.
      })

    return () => {
      cancelled = true
    }
    // The token is validated only when the provider mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => setSession(null)
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () =>
      window.removeEventListener('auth:unauthorized', handleUnauthorized)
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
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token && session?.user),
      signIn,
      signOut,
    }),
    [session, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider

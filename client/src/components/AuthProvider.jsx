import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest, setUnauthorizedHandler } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = setUnauthorizedHandler(() => setUser(null))
    const controller = new AbortController()
    apiRequest('/api/auth/me', { signal: controller.signal })
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
    return () => {
      controller.abort()
      unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (credentials) => {
    const { user: signedInUser } = await apiRequest('/api/auth/login', { method: 'POST', body: credentials })
    setUser(signedInUser)
    return signedInUser
  }, [])

  const signUp = useCallback(async (details) => {
    const { user: newUser } = await apiRequest('/api/auth/register', { method: 'POST', body: details })
    setUser(newUser)
    return newUser
  }, [])

  const signOut = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' })
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const { user: currentUser } = await apiRequest('/api/auth/me')
    setUser(currentUser)
    return currentUser
  }, [])

  const value = useMemo(() => ({ user, loading, signIn, signUp, signOut, refreshUser }), [user, loading, signIn, signUp, signOut, refreshUser])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}

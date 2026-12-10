import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from '../hooks/useAuth'
import {
  clearAuthToken,
  getAuthToken,
  isApiConfigured,
  setAuthToken,
} from '../services/apiClient'
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/authService'

/**
 * Provides authenticated user state, token lifecycle, and role helpers across routes.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => getAuthToken())
  const [isLoading, setIsLoading] = useState(() => Boolean(getAuthToken() && isApiConfigured()))

  const resetSession = useCallback(() => {
    clearAuthToken()
    setToken('')
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const activeToken = getAuthToken()
    if (!activeToken || !isApiConfigured()) {
      setIsLoading(false)
      return null
    }

    try {
      const response = await fetchCurrentUser()
      const loadedUser = response?.data?.user || null
      setUser(loadedUser)
      return loadedUser
    } catch (error) {
      if (error.statusCode === 401 || error.statusCode === 403) {
        resetSession()
      } else {
        setUser(null)
      }
      return null
    } finally {
      setIsLoading(false)
    }
  }, [resetSession])

  useEffect(() => {
    const activeToken = getAuthToken()
    if (!activeToken || !isApiConfigured()) {
      return undefined
    }

    let cancelled = false
    fetchCurrentUser()
      .then((response) => {
        if (!cancelled) {
          setUser(response?.data?.user || null)
        }
      })
      .catch((error) => {
        if (cancelled) return
        if (error.statusCode === 401 || error.statusCode === 403) {
          clearAuthToken()
          setToken('')
          setUser(null)
        } else {
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const response = await loginUser(credentials)
    const nextToken = response?.data?.token
    const nextUser = response?.data?.user

    if (!nextToken || !nextUser) {
      throw new Error('Unexpected authentication response from server.')
    }

    setAuthToken(nextToken)
    setToken(nextToken)
    setUser(nextUser)
    return nextUser
  }, [])

  const register = useCallback(async (payload) => {
    const response = await registerUser(payload)
    const nextToken = response?.data?.token
    const nextUser = response?.data?.user

    if (!nextToken || !nextUser) {
      throw new Error('Unexpected registration response from server.')
    }

    setAuthToken(nextToken)
    setToken(nextToken)
    setUser(nextUser)
    return nextUser
  }, [])

  const logout = useCallback(async () => {
    try {
      if (getAuthToken() && isApiConfigured()) {
        await logoutUser()
      }
    } catch {
      // Clear local session regardless of server/network status
    } finally {
      resetSession()
    }
  }, [resetSession])

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'admin',
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, token, isLoading, login, register, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { api, bootstrapSession, clearAuthStorage, logoutOnServer } from './api'

interface User {
  id: number
  email: string
  role: string
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  error: string | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  /** Сброс сессии на клиенте (например после 401 на новых API). */
  invalidateSession: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    bootstrapSession()
      .then(u => {
        if (!cancelled) setUser(u)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogin(email: string, password: string) {
    setError(null)
    try {
      const res = await api.login(email, password)
      setUser(res.user)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Ошибка входа')
      throw e
    }
  }

  async function handleRegister(email: string, password: string) {
    setError(null)
    try {
      const res = await api.register(email, password)
      setUser(res.user)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Ошибка регистрации')
      throw e
    }
  }

  async function logout() {
    await logoutOnServer()
    clearAuthStorage()
    setUser(null)
  }

  function invalidateSession() {
    clearAuthStorage()
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login: handleLogin,
        register: handleRegister,
        logout,
        invalidateSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

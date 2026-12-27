import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from '../hooks/useAuth'
import { setUnauthorizedHandler } from '../services/api'
import * as authService from '../services/auth'

export function AuthProvider({ children, onSessionExpired, onNavigate }) {
  const [user, setUser] = useState(null)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)
  const isLoggingOutRef = useRef(false)

  // Remove resquícios de versões anteriores que guardavam token/usuário no localStorage
  useEffect(() => {
    localStorage.removeItem('organizeme_token')
    localStorage.removeItem('organizeme_user')
  }, [])

  const logout = useCallback(async ({ notifyReason } = {}) => {
    if (isLoggingOutRef.current) return
    isLoggingOutRef.current = true
    try {
      await authService.logoutUser()
    } finally {
      setUser(null)
      if (notifyReason && onSessionExpired) {
        onSessionExpired(notifyReason)
      }
      if (onNavigate) {
        onNavigate('/login')
      }
      isLoggingOutRef.current = false
    }
  }, [onSessionExpired, onNavigate])

  // Registra o handler único para respostas 401/403 vindas de qualquer chamada via apiFetch
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout({ notifyReason: 'Sua sessão expirou. Faça login novamente.' })
    })
    return () => setUnauthorizedHandler(null)
  }, [logout])

  // Valida a sessão atual via cookie HttpOnly ao iniciar a aplicação
  useEffect(() => {
    let active = true
    async function verifySession() {
      try {
        const userData = await authService.getCurrentUser()
        if (active && userData) {
          setUser(userData)
        }
      } catch {
        if (active) {
          setUser(null)
        }
      } finally {
        if (active) {
          setIsCheckingAuth(false)
        }
      }
    }
    verifySession()
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const data = await authService.loginUser(credentials)
    const userData = { name: data.name, email: data.email }
    setUser(userData)
    return userData
  }, [])

  const register = useCallback(async (userInfo) => {
    const data = await authService.registerUser(userInfo)
    const userData = { name: data.name, email: data.email }
    setUser(userData)
    return userData
  }, [])

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isCheckingAuth,
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

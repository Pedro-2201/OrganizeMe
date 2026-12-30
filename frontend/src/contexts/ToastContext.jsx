import { useCallback, useMemo, useState } from 'react'
import Toast from '../components/Toast'
import { ToastContext } from '../hooks/useToast'

const MAX_VISIBLE_TOASTS = 5

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback((message, type = 'success', duration) => {
    const id = Date.now() + Math.random().toString(36).slice(2, 6)
    setToasts((current) => [
      ...current.slice(-(MAX_VISIBLE_TOASTS - 1)),
      { id, message, type, duration },
    ])
  }, [])

  const value = useMemo(
    () => ({ toasts, notify, dismissToast }),
    [toasts, notify, dismissToast]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  )
}

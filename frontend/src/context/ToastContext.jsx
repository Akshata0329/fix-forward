import { useCallback, useState } from 'react'
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react'
import { ToastContext } from '../hooks/useToast'

const TOAST_ICONS = {
  success: CheckCircle2,
  info: Info,
  warning: AlertCircle,
}

const TOAST_STYLES = {
  success: 'bg-civic-surface-raised border-emerald-400/30 text-civic-text-primary',
  info: 'bg-civic-surface-raised border-civic-border-strong text-civic-text-primary',
  warning: 'bg-civic-surface-raised border-amber-400/30 text-civic-text-primary',
}

const TOAST_ICON_STYLES = {
  success: 'text-state-success',
  info: 'text-state-info',
  warning: 'text-state-warning',
}

/**
 * Lightweight UI notification provider for non-blocking feedback across routes.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 3500)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
        >
          {toasts.map((toast) => {
            const Icon = TOAST_ICONS[toast.type] || Info
            return (
              <div
                key={toast.id}
                className={`flex items-start gap-3 rounded-civic-card border p-3.5 shadow-civic-raised ${TOAST_STYLES[toast.type] || TOAST_STYLES.info}`}
              >
                <Icon className={`${TOAST_ICON_STYLES[toast.type] || TOAST_ICON_STYLES.info} mt-0.5 shrink-0`} size={18} />
                <p className="text-sm font-medium flex-1">{toast.message}</p>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="rounded-md text-civic-text-muted transition hover:text-civic-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  aria-label="Dismiss notification"
                >
                  <X size={16} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </ToastContext.Provider>
  )
}

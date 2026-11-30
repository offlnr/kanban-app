import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { IconCheck, IconInfo, IconX } from '../components/icons'

type ToastType = 'success' | 'error' | 'info'

interface Toast {
  id: string
  type: ToastType
  message: string
}

interface ToastAPI {
  success: (msg: string) => void
  error: (msg: string) => void
  info: (msg: string) => void
}

const ToastContext = createContext<ToastAPI>(null!)

const ICONS: Record<ToastType, ReactNode> = {
  success: <IconCheck size={14} strokeWidth={2.5} />,
  error: <IconX size={14} strokeWidth={2.5} />,
  info: <IconInfo size={14} strokeWidth={2.5} />,
}

const STYLES: Record<ToastType, string> = {
  success: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  error: 'bg-red-500/15 text-red-600 dark:text-red-400',
  info: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const add = useCallback((type: ToastType, message: string) => {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev.slice(-3), { id, type, message }])
    setTimeout(() => dismiss(id), 3500)
  }, [dismiss])

  const api: ToastAPI = {
    success: (msg) => add('success', msg),
    error: (msg) => add('error', msg),
    info: (msg) => add('info', msg),
  }

  return (
    <ToastContext.Provider value={api}>
      {children}

      {/* Toast container */}
      <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-[100] flex flex-col items-end gap-2 sm:left-auto" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className="card pointer-events-auto flex w-full animate-toast-in items-center gap-3 py-3 pr-3 pl-3.5 text-sm font-medium shadow-elevated sm:w-auto sm:max-w-sm sm:min-w-72"
          >
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${STYLES[toast.type]}`}>
              {ICONS[toast.type]}
            </span>
            <span className="flex-1">{toast.message}</span>
            <button onClick={() => dismiss(toast.id)} className="icon-btn-sm !h-6 !w-6" aria-label="Close">
              <IconX size={12} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)

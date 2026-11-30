import { createContext, useContext, useState, useRef, useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconAlert, IconTrash } from '../components/icons'

interface ConfirmOptions {
  title?: string
  message: string
  confirmLabel?: string
  danger?: boolean
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn>(null!)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [state, setState] = useState<(ConfirmOptions & { visible: boolean }) | null>(null)
  const resolveRef = useRef<(value: boolean) => void>(null!)

  const confirm: ConfirmFn = (options) => {
    const opts = typeof options === 'string' ? { message: options } : options
    setState({ ...opts, visible: true })
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve
    })
  }

  const respond = (value: boolean) => {
    setState(null)
    resolveRef.current?.(value)
  }

  useEffect(() => {
    if (!state?.visible) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && respond(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [state?.visible])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      {state?.visible && (
        <div
          className="fixed inset-0 z-[90] flex animate-fade-in items-center justify-center bg-gray-950/40 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          onClick={() => respond(false)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl shadow-elevated border border-gray-200/80 dark:border-white/10 animate-scale-in w-full max-w-sm p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${state.danger ? 'bg-red-50 text-red-600 ring-1 ring-red-100 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/20' : 'bg-amber-50 text-amber-600 ring-1 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20'}`}>
              {state.danger ? <IconTrash size={20} /> : <IconAlert size={20} />}
            </div>

            {state.title && (
              <h3 className="mb-1 text-center text-lg font-semibold tracking-tight">{state.title}</h3>
            )}
            <p className="text-center text-sm text-gray-500 dark:text-gray-400 mb-6">{state.message}</p>

            <div className="flex gap-3">
              <button
                onClick={() => respond(false)}
                className="btn-secondary flex-1 !py-2.5"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={() => respond(true)}
                className={`flex-1 !py-2.5 ${state.danger ? 'btn-danger' : 'btn-primary'}`}
              >
                {state.confirmLabel ?? (state.danger ? t('common.delete') : t('common.confirm'))}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}

export const useConfirm = () => useContext(ConfirmContext)

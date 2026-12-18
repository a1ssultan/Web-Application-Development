import { CheckCircle2, CircleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

interface Toast {
  id: number
  kind: 'success' | 'error'
  message: string
}

interface ToastApi {
  success: (message: string) => void
  error: (message: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)
const VISIBLE_MS = 5000
let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)), [])
  const show = useCallback(
    (kind: Toast['kind'], message: string) => {
      const id = nextId++
      setToasts((all) => [...all, { id, kind, message }])
      setTimeout(() => dismiss(id), VISIBLE_MS)
    },
    [dismiss],
  )
  const value = useMemo<ToastApi>(
    () => ({ success: (message) => show('success', message), error: (message) => show('error', message) }),
    [show],
  )

  return (
    <ToastContext value={value}>
      {children}
      <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 grid justify-items-end gap-2">
        {toasts.map(({ id, kind, message }) => (
          <div
            key={id}
            className="flex w-full max-w-sm items-start gap-3 rounded-lg border border-line bg-white p-4 text-sm shadow-lg"
          >
            {kind === 'success' ? (
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden />
            ) : (
              <CircleAlert className="size-5 shrink-0 text-red-600" aria-hidden />
            )}
            <p className="grow break-words">{message}</p>
            <button type="button" onClick={() => dismiss(id)} aria-label="Dismiss notification" className="text-muted hover:text-ink">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  )
}

export function useToast(): ToastApi {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside ToastProvider')
  return value
}

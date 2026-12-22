import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

export function ToastContainer() {
  const { toasts, dismissToast } = useAppStore()
  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-80 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-start gap-2.5 p-3 rounded-lg bg-[var(--cd-elevated)] border border-[var(--cd-border-strong)] shadow-2xl"
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
          {t.type === 'error' && <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />}
          {t.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />}
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-[var(--cd-text)]">{t.title}</div>
            {t.message && (
              <div className="text-[11px] text-[var(--cd-muted)] mt-0.5 break-words">{t.message}</div>
            )}
          </div>
          <button
            onClick={() => dismissToast(t.id)}
            className="text-[var(--cd-muted)] hover:text-[var(--cd-text)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}

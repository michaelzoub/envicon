import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export interface ToastData {
  id: number
  title: string
  description?: string
  variant?: 'success' | 'error'
}

export function Toast({ toast, onDismiss }: { toast: ToastData | null; onDismiss: () => void }) {
  React.useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onDismiss, 5000)
    return () => clearTimeout(timer)
  }, [toast, onDismiss])

  return (
    <div className="pointer-events-none fixed bottom-20 right-6 z-50" aria-live="polite" aria-atomic="true">
      <AnimatePresence initial={false}>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            className="pointer-events-auto flex items-start gap-2.5 max-w-sm rounded-card bg-white shadow-pop p-3.5"
            role="status"
          >
            <span
              className={[
                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                toast.variant === 'error' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
              ].join(' ')}
              aria-hidden="true"
            >
              {toast.variant === 'error' ? (
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M12 7v6M12 17h.01" />
                </svg>
              ) : (
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-fg-primary">{toast.title}</div>
              {toast.description && <div className="text-xs text-fg-secondary mt-0.5">{toast.description}</div>}
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="btn btn-ghost !p-0 h-6 w-6 shrink-0 text-fg-tertiary"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

import React from 'react'
import { Button } from './Button'

export interface ErrorStateProps {
  title?: string
  message: string
  onReset: () => void
  onRetry?: () => void
}

export function ErrorState({ title = 'Something went wrong', message, onReset, onRetry }: ErrorStateProps) {
  return (
    <div className="mx-auto w-full max-w-[560px] px-6 pb-16 pt-16 lg:px-8">
      <div className="rounded-card border border-red-200 bg-red-50 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <svg className="h-5 w-5 shrink-0 mt-0.5 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-red-700">{title}</h2>
            <p className="text-sm leading-relaxed text-red-600/80">{message}</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onReset}>Start over</Button>
          {onRetry && <Button variant="primary" onClick={onRetry}>Retry</Button>}
        </div>
      </div>
    </div>
  )
}

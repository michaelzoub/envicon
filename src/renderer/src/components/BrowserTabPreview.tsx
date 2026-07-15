import React from 'react'

export interface BrowserTabPreviewProps {
  icon: React.ReactNode
  siteName: string
  label: string
  active?: boolean
}

export function BrowserTabPreview({ icon, siteName, label, active = true }: BrowserTabPreviewProps) {
  return (
    <div aria-label={`${label} browser tab preview`}>
      <div className="rounded-t-[10px] bg-bg-secondary px-2 pt-2">
        <div
          className={[
            'flex min-w-0 items-center gap-2 rounded-t-[8px] px-3 py-[7px]',
            active
              ? 'bg-white shadow-[0_0_0_1px_rgba(18,18,22,0.07)]'
              : 'bg-transparent'
          ].join(' ')}
        >
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">{icon}</span>
          <span className="min-w-0 truncate text-xs text-fg-primary">{siteName}</span>
          <svg
            className="ml-auto h-3 w-3 shrink-0 text-fg-tertiary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </div>
      </div>
      <div className="flex h-6 items-center gap-1.5 rounded-b-[4px] border-t border-border bg-white px-2.5">
        <span className="h-1.5 w-1.5 rounded-full bg-bg-hover" aria-hidden="true" />
        <span className="h-1.5 w-1.5 rounded-full bg-bg-hover" aria-hidden="true" />
        <span className="ml-1 h-2 flex-1 rounded-full bg-bg-secondary" aria-hidden="true" />
      </div>
    </div>
  )
}

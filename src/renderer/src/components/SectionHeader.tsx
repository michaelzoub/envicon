import React from 'react'

export interface SectionHeaderProps {
  title: string
  description?: string
  actions?: React.ReactNode
}

export function SectionHeader({ title, description, actions }: SectionHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 space-y-0.5">
        <h3 className="text-base font-semibold text-fg-primary tracking-[-0.01em]">{title}</h3>
        {description && <p className="text-[13px] text-fg-secondary">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  )
}

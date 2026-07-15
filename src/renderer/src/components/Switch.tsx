import React from 'react'

export interface SwitchProps {
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
}

export function Switch({ id, checked, onCheckedChange, disabled }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={[
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full',
        'transition-colors duration-150 ease-out-strong disabled:opacity-55',
        checked
          ? 'bg-fg-primary'
          : 'bg-bg-secondary shadow-[inset_0_0_0_1px_rgba(18,18,22,0.1)]'
      ].join(' ')}
    >
      <span
        className={[
          'inline-block h-[18px] w-[18px] rounded-full bg-white',
          'shadow-[0_0_0_1px_rgba(18,18,22,0.06),0_1px_2px_rgba(18,18,22,0.15)]',
          'transition-transform duration-150 ease-out-strong',
          checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
        ].join(' ')}
      />
    </button>
  )
}

import React from 'react'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  disabled?: boolean
  title?: string
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  ariaLabel: string
  size?: 'sm' | 'md'
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md'
}: SegmentedControlProps<T>) {
  const height = size === 'sm' ? 'h-7' : 'h-8'
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-0.5 p-0.5 rounded-control bg-bg-secondary"
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            role="tab"
            type="button"
            aria-selected={selected}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={[
              height,
              'px-3 rounded-[6px] text-[13px] font-medium whitespace-nowrap',
              'transition-[transform,background-color,color,box-shadow] duration-150 ease-out-strong',
              selected
                ? 'bg-white text-fg-primary shadow-[0_0_0_1px_rgba(18,18,22,0.06),0_1px_2px_rgba(18,18,22,0.07)]'
                : 'text-fg-secondary hover:text-fg-primary',
              option.disabled ? 'opacity-50 cursor-default hover:text-fg-secondary' : 'active:scale-[0.97]'
            ].join(' ')}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

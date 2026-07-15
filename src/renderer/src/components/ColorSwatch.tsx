import React from 'react'

export interface ColorSwatchProps {
  color: string
  name?: string
  selected: boolean
  onSelect: (color: string) => void
}

export function ColorSwatch({ color, name, selected, onSelect }: ColorSwatchProps) {
  const label = name ? `${name} (${color})` : color
  return (
    <button
      type="button"
      onClick={() => onSelect(color)}
      aria-label={label}
      title={label}
      aria-pressed={selected}
      className={[
        'relative h-8 w-8 rounded-control shrink-0',
        'transition-[transform,box-shadow] duration-140 ease-out-strong active:scale-[0.97]',
        selected
          ? 'shadow-[0_0_0_2px_#ffffff,0_0_0_4px_#18181b]'
          : 'shadow-[inset_0_0_0_1px_rgba(18,18,22,0.12)] hover:shadow-[inset_0_0_0_1px_rgba(18,18,22,0.25)]'
      ].join(' ')}
      style={{ backgroundColor: color }}
    >
      {selected && (
        <svg
          className="absolute inset-0 m-auto h-4 w-4 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6L9 17l-5-5" />
        </svg>
      )}
    </button>
  )
}

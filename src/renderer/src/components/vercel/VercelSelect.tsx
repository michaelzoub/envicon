import React from 'react'
import { Button } from '../Button'
import { Surface } from '../Surface'

export interface VercelSelectItem {
  id: string
  label: string
  sublabel?: string
}

export interface VercelSelectProps {
  title: string
  subtitle?: string
  items: VercelSelectItem[]
  onSelect: (item: VercelSelectItem) => void
  onBack?: () => void
  onTokenRemove?: () => void
}

export function VercelSelect({ title, subtitle, items, onSelect, onBack, onTokenRemove }: VercelSelectProps) {
  const [search, setSearch] = React.useState('')

  const filtered = React.useMemo(() => {
    if (!search.trim()) return items
    const lower = search.toLowerCase()
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(lower) ||
        (item.sublabel && item.sublabel.toLowerCase().includes(lower))
    )
  }, [items, search])

  return (
    <div className="mx-auto w-full max-w-[640px] px-6 pb-16 pt-8 lg:px-8 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-fg-primary">{title}</h2>
          {subtitle && <p className="text-[13px] text-fg-tertiary">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {onBack && <Button variant="secondary" size="sm" onClick={onBack}>Back</Button>}
          {onTokenRemove && <Button variant="ghost" size="sm" onClick={onTokenRemove}>Reset token</Button>}
        </div>
      </div>

      {items.length > 6 && (
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search…"
          className="input w-full h-10 px-3.5 text-sm"
        />
      )}

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-xs text-fg-tertiary">No results</p>
      ) : (
        <Surface padding="none" className="overflow-hidden">
          <ul className="p-1">
            {filtered.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="flex w-full flex-col gap-0.5 rounded-control px-3 py-2.5 text-left transition-[background-color,transform] duration-140 ease-out-strong hover:bg-bg-hover active:scale-[0.99]"
                >
                  <span className="truncate text-sm font-medium text-fg-primary">{item.label}</span>
                  {item.sublabel && <span className="truncate text-xs text-fg-tertiary">{item.sublabel}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Surface>
      )}
    </div>
  )
}

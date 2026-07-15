import React from 'react'

export interface ColorInputProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}

function expandShortHex(hex: string): string {
  const short = /^#([0-9A-Fa-f]{3})$/.exec(hex)
  if (!short) return hex
  const [r, g, b] = short[1]
  return `#${r}${r}${g}${g}${b}${b}`
}

export function normalizeHex(raw: string): string | null {
  let value = raw.trim()
  if (!value) return null
  if (!value.startsWith('#')) value = `#${value}`
  if (!/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(value)) return null
  return expandShortHex(value).toUpperCase()
}

export function ColorInput({ id, label, value, onChange }: ColorInputProps) {
  const [text, setText] = React.useState(value)
  const [invalid, setInvalid] = React.useState(false)

  React.useEffect(() => {
    setText(value)
    setInvalid(false)
  }, [value])

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setText(next)
    const normalized = normalizeHex(next)
    if (normalized) {
      setInvalid(false)
      onChange(normalized)
    } else {
      setInvalid(next.trim().length > 0)
    }
  }

  const handleBlur = () => {
    const normalized = normalizeHex(text)
    if (normalized) {
      setText(normalized)
      setInvalid(false)
    } else {
      setText(value)
      setInvalid(false)
    }
  }

  return (
    <div className="flex items-center gap-2.5">
      <label className="sr-only" htmlFor={`picker-${id}`}>
        {label} color picker
      </label>
      <input
        id={`picker-${id}`}
        type="color"
        value={expandShortHex(value)}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        className="h-9 w-9 shrink-0 rounded-control"
        aria-label={`${label} color picker`}
      />
      <div className="flex-1 min-w-0">
        <label className="sr-only" htmlFor={`hex-${id}`}>
          {label} hex value
        </label>
        <input
          id={`hex-${id}`}
          type="text"
          value={text}
          onChange={handleTextChange}
          onBlur={handleBlur}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={invalid}
          aria-describedby={invalid ? `hex-error-${id}` : undefined}
          className={[
            'input w-full h-9 px-3 text-[13px] font-mono uppercase',
            invalid ? '!shadow-[inset_0_0_0_1px_#dc2626,0_0_0_3px_rgba(220,38,38,0.1)]' : ''
          ].join(' ')}
          aria-label={`${label} hex color value`}
        />
        {invalid && (
          <p id={`hex-error-${id}`} role="alert" className="mt-1 text-xs text-red-600">
            Enter a valid hex color, like #F97316.
          </p>
        )}
      </div>
    </div>
  )
}

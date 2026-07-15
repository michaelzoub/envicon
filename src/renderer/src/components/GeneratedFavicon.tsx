import React from 'react'
import type { CustomizationOptions } from '@shared/types'

export interface GeneratedFaviconProps {
  faviconSourcePath: string | null
  color: string
  customization: CustomizationOptions
  labelChar: string
  size: number
  alt: string
  className?: string
}

export function GeneratedFavicon({
  faviconSourcePath,
  color,
  customization,
  labelChar,
  size,
  alt,
  className = ''
}: GeneratedFaviconProps) {
  const [preview, setPreview] = React.useState<string | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    if (!faviconSourcePath) {
      setPreview(null)
      setFailed(false)
      return
    }
    let cancelled = false
    window.envicon
      .generatePreview({
        faviconSourcePath,
        color,
        customization: { ...customization, labelChar },
        size,
        labelChar
      })
      .then((base64) => {
        if (!cancelled) {
          setPreview(base64)
          setFailed(false)
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [faviconSourcePath, color, customization, size, labelChar])

  if (!preview) {
    return (
      <span
        className={`inline-block shrink-0 rounded-[4px] ${failed ? 'bg-red-100' : 'bg-bg-secondary'} ${className}`}
        style={{ width: size, height: size }}
        role="img"
        aria-label={failed ? `${alt} (failed to render)` : `${alt} (loading)`}
      />
    )
  }

  return (
    <img
      key={preview}
      src={`data:image/png;base64,${preview}`}
      alt={alt}
      width={size}
      height={size}
      className={`shrink-0 object-contain animate-scale-in ${className}`}
    />
  )
}

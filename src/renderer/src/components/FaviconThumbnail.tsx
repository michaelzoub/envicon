import React from 'react'

export interface FaviconThumbnailProps {
  path: string | null
  size?: number
  className?: string
  alt: string
}

export function FaviconThumbnail({ path, size = 32, className = '', alt }: FaviconThumbnailProps) {
  const [data, setData] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    setData(null)
    if (!path) return
    window.envicon
      .readImage(path, 64)
      .then((base64) => {
        if (!cancelled) setData(base64)
      })
      .catch(() => {
        if (!cancelled) setData(null)
      })
    return () => {
      cancelled = true
    }
  }, [path])

  if (!data) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[6px] bg-bg-secondary text-fg-tertiary ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg className="h-1/2 w-1/2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <circle cx="9" cy="9" r="2" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      </span>
    )
  }

  return (
    <img
      src={`data:image/png;base64,${data}`}
      alt={alt}
      width={size}
      height={size}
      className={`shrink-0 object-contain [outline:1px_solid_rgba(0,0,0,0.1)] outline-offset-[-1px] rounded-[4px] ${className}`}
    />
  )
}

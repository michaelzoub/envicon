import React from 'react'

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-control bg-bg-secondary ${className}`}
    />
  )
}

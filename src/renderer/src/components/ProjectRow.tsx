import React from 'react'
import type { StoredProject } from '@shared/types'

const FRAMEWORK_LABELS: Record<string, string> = {
  'next-app-router': 'Next.js',
  'next-pages-router': 'Next.js',
  'vite-react': 'Vite',
  astro: 'Astro',
  'plain-html': 'HTML'
}

function shortenPath(path: string): string {
  const home = path.match(/^\/Users\/[^/]+/)
  const shortened = home ? path.replace(home[0], '~') : path
  const parts = shortened.split('/')
  if (parts.length <= 5) return shortened
  return [...parts.slice(0, 2), '…', ...parts.slice(-2)].join('/')
}

export interface ProjectRowProps {
  project: StoredProject
  onOpen: (path: string) => void
  onRemove?: (path: string) => void
}

export function ProjectRow({ project, onOpen, onRemove }: ProjectRowProps) {
  const framework = FRAMEWORK_LABELS[project.framework] ?? (project.framework || null)

  const handleContextMenu = (e: React.MouseEvent) => {
    if (!onRemove) return
    e.preventDefault()
    onRemove(project.canonicalPath)
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(project.canonicalPath)}
      onContextMenu={handleContextMenu}
      className={[
        'group flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left',
        'transition-[background-color,transform] duration-140 ease-out-strong',
        'hover:bg-bg-hover active:scale-[0.99]'
      ].join(' ')}
    >
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-bg-secondary text-fg-secondary"
        aria-hidden="true"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-fg-primary">{project.displayName}</span>
          {framework && (
            <span className="shrink-0 rounded-[5px] bg-bg-secondary px-1.5 py-px text-[11px] font-medium text-fg-secondary">
              {framework}
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-fg-tertiary">{shortenPath(project.canonicalPath)}</span>
      </span>
      <svg
        className="h-4 w-4 shrink-0 text-fg-tertiary opacity-0 transition-opacity duration-140 group-hover:opacity-100 group-focus-visible:opacity-100"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
  )
}

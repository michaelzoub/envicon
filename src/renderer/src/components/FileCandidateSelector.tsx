import React from 'react'
import * as Popover from '@radix-ui/react-popover'
import type { FaviconCandidate } from '@shared/types'
import { Button } from './Button'
import { Surface } from './Surface'
import { SectionHeader } from './SectionHeader'
import { FaviconThumbnail } from './FaviconThumbnail'

export interface FileCandidateSelectorProps {
  candidates: FaviconCandidate[]
  selectedPath: string | null
  onSelect: (path: string) => void
  onChooseManually: () => void
}

function candidateFor(candidates: FaviconCandidate[], path: string | null): FaviconCandidate | null {
  if (path) {
    const match = candidates.find((c) => c.path === path)
    if (match) return match
  }
  return candidates[0] ?? null
}

export function FileCandidateSelector({
  candidates,
  selectedPath,
  onSelect,
  onChooseManually
}: FileCandidateSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const selected = candidateFor(candidates, selectedPath)
  const isManual = selectedPath !== null && !candidates.some((c) => c.path === selectedPath)

  return (
    <section className="space-y-3" aria-label="Favicon source">
      <SectionHeader
        title="Favicon source"
        description="The base icon Envicon recolors for each environment."
        actions={
          <Button variant="secondary" size="sm" onClick={onChooseManually}>
            Choose manually
          </Button>
        }
      />

      {candidates.length === 0 && !selectedPath ? (
        <Surface className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-bg-secondary text-fg-tertiary" aria-hidden="true">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-fg-primary">No favicon detected</p>
            <p className="text-[13px] text-fg-secondary">
              Pick an image manually to use as the favicon source.
            </p>
          </div>
        </Surface>
      ) : (
        <Surface className="flex items-center gap-3.5">
          <FaviconThumbnail
            path={selectedPath ?? selected?.path ?? null}
            size={40}
            alt="Selected favicon source"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-fg-primary">
              {isManual
                ? selectedPath?.split('/').pop()
                : selected?.relativePath ?? 'Unknown'}
            </div>
            <div className="truncate text-xs text-fg-tertiary">
              {isManual
                ? 'Chosen manually'
                : selected
                  ? `${selected.source} · ${selected.format.toUpperCase()}`
                  : ''}
            </div>
          </div>
          {candidates.length > 1 && (
            <Popover.Root open={open} onOpenChange={setOpen}>
              <Popover.Trigger asChild>
                <Button variant="secondary" size="sm" aria-label="Change favicon source">
                  Change source
                  <svg className="h-3.5 w-3.5 -mr-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </Button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  sideOffset={6}
                  className="z-40 w-[340px] rounded-card bg-white p-1 shadow-pop animate-scale-in origin-[var(--radix-popover-content-transform-origin)]"
                >
                  <div className="px-2.5 pb-1 pt-2 text-xs font-medium text-fg-tertiary">
                    {candidates.length} candidates detected
                  </div>
                  <ul role="listbox" aria-label="Favicon candidates">
                    {candidates.map((candidate) => {
                      const isSelected = candidate.path === (selectedPath ?? selected?.path)
                      return (
                        <li key={candidate.path}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              onSelect(candidate.path)
                              setOpen(false)
                            }}
                            className={[
                              'flex w-full items-center gap-3 rounded-control px-2.5 py-2 text-left',
                              'transition-[background-color] duration-140 hover:bg-bg-hover'
                            ].join(' ')}
                          >
                            <FaviconThumbnail path={candidate.path} size={28} alt="" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium text-fg-primary">
                                {candidate.relativePath}
                              </span>
                              <span className="block truncate text-xs text-fg-tertiary">
                                {candidate.source} · {candidate.format.toUpperCase()}
                              </span>
                            </span>
                            {isSelected && (
                              <svg className="h-4 w-4 shrink-0 text-fg-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M20 6L9 17l-5-5" />
                              </svg>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
        </Surface>
      )}
    </section>
  )
}

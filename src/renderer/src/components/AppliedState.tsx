import React from 'react'
import { motion } from 'framer-motion'
import type { ApplyResult, ChangePlan } from '@shared/types'
import { Button } from './Button'
import { Surface } from './Surface'

export interface AppliedStateProps {
  result: ApplyResult
  projectPath: string
  plan: ChangePlan | null
  onOpenProject: () => void
  onRevert: () => void
  onModifySettings: () => void
}

export function AppliedState({
  result,
  projectPath: _projectPath,
  plan,
  onOpenProject,
  onRevert,
  onModifySettings
}: AppliedStateProps) {
  const hasErrors = result.errors.length > 0
  const [diffOpen, setDiffOpen] = React.useState(false)

  return (
    <div className="mx-auto w-full max-w-[640px] px-6 pb-16 pt-8 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        className="space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600" aria-hidden="true">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </span>
          <div>
            <h2 className="text-base font-semibold text-fg-primary">Favicons applied</h2>
            <p className="text-[13px] text-fg-secondary">Environment-specific favicons have been written to your project.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Surface padding="md">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-fg-tertiary">
              Created ({result.createdFiles.length})
            </div>
            {result.createdFiles.length === 0 ? (
              <p className="text-xs text-fg-tertiary">None</p>
            ) : (
              <ul className="space-y-1">
                {result.createdFiles.map((path) => {
                  const filename = path.split('/').pop()
                  return (
                    <li key={path} className="truncate text-xs font-mono text-fg-secondary" title={path}>
                      {filename}
                    </li>
                  )
                })}
              </ul>
            )}
          </Surface>
          <Surface padding="md">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-fg-tertiary">
              Modified ({result.modifiedFiles.length})
            </div>
            {result.modifiedFiles.length === 0 ? (
              <p className="text-xs text-fg-tertiary">None</p>
            ) : (
              <ul className="space-y-1">
                {result.modifiedFiles.map((path) => {
                  const filename = path.split('/').pop()
                  return (
                    <li key={path} className="truncate text-xs font-mono text-fg-secondary" title={path}>
                      {filename}
                    </li>
                  )
                })}
              </ul>
            )}
          </Surface>
        </div>

        {hasErrors && (
          <div className="rounded-card border border-red-200 bg-red-50 p-4">
            <div className="text-[13px] font-medium text-red-700">Some issues occurred</div>
            <ul className="mt-1.5 space-y-0.5">
              {result.errors.map((error, index) => (
                <li key={index} className="text-xs font-mono text-red-600">{error}</li>
              ))}
            </ul>
          </div>
        )}

        {plan?.diff && (
          <Surface padding="none" className="overflow-hidden">
            <button
              type="button"
              onClick={() => setDiffOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors duration-140 hover:bg-bg-secondary"
              aria-expanded={diffOpen}
            >
              <span className="text-[13px] font-medium text-fg-secondary">View code diff</span>
              <svg
                className="h-4 w-4 text-fg-tertiary transition-transform duration-160 ease-out-strong"
                style={{ transform: diffOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {diffOpen && (
              <pre className="border-t border-border bg-bg-secondary p-3 text-xs text-fg-secondary max-h-80 overflow-auto">
                {plan.diff}
              </pre>
            )}
          </Surface>
        )}

        <div className="flex gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={onOpenProject}>
            Reveal in Finder
          </Button>
          <Button variant="danger" size="sm" onClick={onRevert}>
            Revert
          </Button>
          <Button variant="ghost" size="sm" onClick={onModifySettings}>
            Modify settings
          </Button>
        </div>
      </motion.div>
    </div>
  )
}

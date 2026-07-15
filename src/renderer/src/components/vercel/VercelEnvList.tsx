import React from 'react'
import type { VercelEnvVar, VercelCustomEnvironment } from '@shared/types'
import { Button } from '../Button'
import { Surface } from '../Surface'

export interface VercelEnvListProps {
  projectName: string
  envVars: VercelEnvVar[]
  customEnvironments: VercelCustomEnvironment[]
  onAdd: () => void
  onEdit: (envVar: VercelEnvVar) => void
  onDelete: (envVar: VercelEnvVar) => void
  onRefresh: () => void
  onBack: () => void
  refreshing: boolean
}

function targetLabel(target: string, customEnvs: VercelCustomEnvironment[]): string {
  if (target === 'production') return 'Production'
  if (target === 'preview') return 'Preview'
  if (target === 'development') return 'Development'
  const custom = customEnvs.find((e) => e.id === target)
  return custom ? custom.name : target
}

function targetClasses(target: string): string {
  if (target === 'production') return 'bg-emerald-50 text-emerald-700'
  if (target === 'preview') return 'bg-violet-50 text-violet-700'
  if (target === 'development') return 'bg-orange-50 text-orange-700'
  return 'bg-blue-50 text-blue-700'
}

export function VercelEnvList({
  projectName,
  envVars,
  customEnvironments,
  onAdd,
  onEdit,
  onDelete,
  onRefresh,
  onBack,
  refreshing
}: VercelEnvListProps) {
  const sorted = React.useMemo(() => {
    return [...envVars].sort((a, b) => a.key.localeCompare(b.key))
  }, [envVars])

  const allTargets = (envVar: VercelEnvVar): string[] => {
    const targets = [...envVar.target]
    if (envVar.customEnvironmentIds) {
      for (const id of envVar.customEnvironmentIds) {
        if (!targets.includes(id)) targets.push(id)
      }
    }
    return targets
  }

  return (
    <div className="mx-auto w-full max-w-[640px] px-6 pb-16 pt-8 lg:px-8 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h2 className="truncate text-lg font-semibold tracking-[-0.015em] text-fg-primary">{projectName}</h2>
          <p className="text-[13px] text-fg-tertiary">
            {envVars.length} environment {envVars.length === 1 ? 'variable' : 'variables'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onRefresh} isLoading={refreshing}>Refresh</Button>
          <Button variant="secondary" size="sm" onClick={onBack}>Change project</Button>
        </div>
      </div>

      <Button variant="primary" onClick={onAdd} className="w-full">
        <svg className="h-4 w-4 -ml-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Add environment variable
      </Button>

      {sorted.length === 0 ? (
        <Surface padding="lg" className="text-center">
          <p className="text-sm text-fg-secondary">No environment variables yet.</p>
          <p className="mt-1 text-[13px] text-fg-tertiary">Click "Add environment variable" to create one.</p>
        </Surface>
      ) : (
        <ul className="space-y-1.5">
          {sorted.map((envVar) => (
            <li key={envVar.id}>
              <Surface padding="md" className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-mono font-medium text-fg-primary">{envVar.key}</span>
                    {envVar.type === 'encrypted' && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-fg-tertiary">
                        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                        encrypted
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {allTargets(envVar).map((target) => (
                      <span
                        key={target}
                        className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${targetClasses(target)}`}
                      >
                        {targetLabel(target, customEnvironments)}
                      </span>
                    ))}
                  </div>

                  <div className="text-[11px] text-fg-tertiary">
                    {envVar.type === 'encrypted' ? 'Value is encrypted (hidden)' : 'Value is plain text (hidden)'}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(envVar)}
                    className="btn btn-ghost h-7 w-7 !p-0"
                    aria-label={`Edit ${envVar.key}`}
                    title="Edit"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(envVar)}
                    className="btn btn-ghost h-7 w-7 !p-0 hover:!bg-red-50 hover:!text-red-600"
                    aria-label={`Delete ${envVar.key}`}
                    title="Delete"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                    </svg>
                  </button>
                </div>
              </Surface>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

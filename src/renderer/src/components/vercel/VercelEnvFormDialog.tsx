import React from 'react'
import type { VercelEnvVar, VercelCustomEnvironment } from '@shared/types'
import { Button } from '../Button'

export interface VercelEnvFormDialogProps {
  envVar: VercelEnvVar | null
  customEnvironments: VercelCustomEnvironment[]
  onSubmit: (key: string, value: string, type: 'encrypted' | 'plain', target: string[], customEnvironmentIds: string[]) => Promise<void>
  onClose: () => void
}

const STANDARD_TARGETS = [
  { value: 'production', label: 'Production' },
  { value: 'preview', label: 'Preview' },
  { value: 'development', label: 'Development' }
] as const

export function VercelEnvFormDialog({ envVar, customEnvironments, onSubmit, onClose }: VercelEnvFormDialogProps) {
  const isEdit = envVar !== null

  const [key, setKey] = React.useState(envVar?.key ?? '')
  const [value, setValue] = React.useState('')
  const [showValue, setShowValue] = React.useState(false)
  const [type, setType] = React.useState<'encrypted' | 'plain'>('encrypted')
  const [selectedTargets, setSelectedTargets] = React.useState<Set<string>>(
    new Set(envVar?.target ?? ['preview'])
  )
  const [selectedCustomEnvs, setSelectedCustomEnvs] = React.useState<Set<string>>(
    new Set(envVar?.customEnvironmentIds ?? [])
  )
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [confirming, setConfirming] = React.useState(false)

  React.useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [submitting, onClose])

  const toggleTarget = (target: string) => {
    setSelectedTargets((prev) => {
      const next = new Set(prev)
      if (next.has(target)) next.delete(target)
      else next.add(target)
      return next
    })
  }

  const toggleCustomEnv = (id: string) => {
    setSelectedCustomEnvs((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const hasAnyTarget = selectedTargets.size > 0 || selectedCustomEnvs.size > 0
  const canSubmit = key.trim().length > 0 && value.length > 0 && hasAnyTarget

  const handleConfirm = async () => {
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(key.trim(), value, type, Array.from(selectedTargets), Array.from(selectedCustomEnvs))
    } catch (err: any) {
      setError(String(err?.message ?? err))
    } finally {
      setSubmitting(false)
    }
  }

  const targetSummary = () => {
    const parts: string[] = []
    for (const t of STANDARD_TARGETS) {
      if (selectedTargets.has(t.value)) parts.push(t.label)
    }
    for (const ce of customEnvironments) {
      if (selectedCustomEnvs.has(ce.id)) parts.push(ce.name)
    }
    return parts.join(', ')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30" onClick={() => !submitting && onClose()}>
      <div
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-panel bg-white shadow-pop animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-fg-primary">
              {isEdit ? `Edit ${envVar!.key}` : 'Add environment variable'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn btn-ghost h-7 w-7 !p-0"
              aria-label="Close"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="env-key" className="text-sm font-medium text-fg-primary">Key</label>
            <input
              id="env-key"
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              disabled={isEdit}
              placeholder="e.g. DATABASE_URL"
              autoComplete="off"
              spellCheck={false}
              className="input w-full h-10 px-3.5 text-sm font-mono disabled:opacity-60"
            />
            {isEdit && <p className="text-[11px] text-fg-tertiary">Key cannot be changed when editing.</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="env-value" className="text-sm font-medium text-fg-primary">Value</label>
            <p className="text-[11px] text-fg-tertiary">
              {isEdit
                ? 'Enter a new value. The existing value is encrypted and cannot be read back.'
                : 'The value will be stored securely on Vercel.'}
            </p>
            <div className="relative">
              <input
                id="env-value"
                type={showValue ? 'text' : 'password'}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={isEdit ? 'Enter new value' : 'Enter value'}
                autoComplete="off"
                spellCheck={false}
                className="input w-full h-10 px-3.5 pr-20 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowValue((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs text-fg-tertiary transition-colors hover:text-fg-secondary"
              >
                {showValue ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-fg-primary">Type</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setType('encrypted')}
                className={[
                  'btn h-9 flex-1 text-sm',
                  type === 'encrypted' ? 'btn-secondary !shadow-[0_0_0_1px_var(--fg-primary)]' : 'btn-ghost'
                ].join(' ')}
              >
                Encrypted (secret)
              </button>
              <button
                type="button"
                onClick={() => setType('plain')}
                className={[
                  'btn h-9 flex-1 text-sm',
                  type === 'plain' ? 'btn-secondary !shadow-[0_0_0_1px_var(--fg-primary)]' : 'btn-ghost'
                ].join(' ')}
              >
                Plain (non-sensitive)
              </button>
            </div>
            <p className="text-[11px] text-fg-tertiary">
              Use encrypted for secrets (API keys, passwords). Use plain for non-sensitive configuration values.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-fg-primary">Environments</label>
            <p className="text-[11px] text-fg-tertiary">Select one or more target environments for this variable.</p>
            <div className="space-y-2">
              {STANDARD_TARGETS.map((target) => (
                <label
                  key={target.value}
                  className="flex cursor-pointer items-center gap-2.5 rounded-control bg-bg-secondary px-3.5 py-2.5 transition-colors duration-140 hover:bg-bg-hover"
                >
                  <input
                    type="checkbox"
                    checked={selectedTargets.has(target.value)}
                    onChange={() => toggleTarget(target.value)}
                    className="h-4 w-4 rounded"
                  />
                  <span className="text-sm text-fg-primary">{target.label}</span>
                </label>
              ))}

              {customEnvironments.length > 0 && (
                <>
                  <div className="pt-1 text-[10px] font-medium uppercase tracking-wide text-fg-tertiary">
                    Custom environments
                  </div>
                  {customEnvironments.map((env) => (
                    <label
                      key={env.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-control bg-bg-secondary px-3.5 py-2.5 transition-colors duration-140 hover:bg-bg-hover"
                    >
                      <input
                        type="checkbox"
                        checked={selectedCustomEnvs.has(env.id)}
                        onChange={() => toggleCustomEnv(env.id)}
                        className="h-4 w-4 rounded"
                      />
                      <span className="text-sm text-fg-primary">{env.name}</span>
                      {env.description && <span className="truncate text-xs text-fg-tertiary">{env.description}</span>}
                    </label>
                  ))}
                </>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-control border border-red-200 bg-red-50 p-3 text-xs text-red-600">{error}</div>
          )}

          {confirming ? (
            <div className="space-y-3 rounded-control border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-start gap-2">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-amber-800">{isEdit ? 'Confirm update' : 'Confirm creation'}</p>
                  <p className="text-xs text-amber-700">
                    {isEdit ? 'Update' : 'Create'} <span className="font-mono font-medium">{key.trim()}</span> as <span className="font-medium">{type}</span> for: {targetSummary()}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="primary" size="sm" onClick={handleConfirm} isLoading={submitting}>
                  Yes, {isEdit ? 'update' : 'create'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={submitting}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-3 pt-1">
              <Button variant="primary" onClick={() => setConfirming(true)} disabled={!canSubmit} className="flex-1">
                {isEdit ? 'Update variable' : 'Create variable'}
              </Button>
              <Button variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

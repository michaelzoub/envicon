import React from 'react'
import { Button } from '../Button'
import { Surface } from '../Surface'

export interface VercelTokenInputProps {
  onSaved: () => void
}

export function VercelTokenInput({ onSaved }: VercelTokenInputProps) {
  const [token, setToken] = React.useState('')
  const [showToken, setShowToken] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleSave = async () => {
    if (!token.trim()) {
      setError('Please enter a Vercel API token.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await window.envicon.vercelSaveToken(token.trim())
      setToken('')
      onSaved()
    } catch (err: any) {
      setError(String(err?.message ?? err))
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveToken = async () => {
    try {
      await window.envicon.vercelDeleteToken()
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto w-full max-w-[640px] px-6 pb-16 pt-8 lg:px-8 space-y-6">
      <div className="space-y-2.5">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-fg-primary">
          Vercel environment variables
        </h1>
        <p className="max-w-[52ch] text-sm leading-relaxed text-fg-secondary">
          Manage environment variables across your Vercel projects, scoped to specific
          environments (production, preview, development, or custom).
        </p>
      </div>

      <Surface className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="vercel-token" className="text-sm font-medium text-fg-primary">
            Vercel API Token
          </label>
          <p className="text-xs text-fg-tertiary">
            Create a token at{' '}
            <a
              href="https://vercel.com/account/tokens"
              target="_blank"
              rel="noopener noreferrer"
              className="text-fg-secondary underline hover:text-fg-primary transition-colors"
            >
              vercel.com/account/tokens
            </a>
            . The token is stored securely using OS-level encryption.
          </p>
        </div>

        <div className="relative">
          <input
            id="vercel-token"
            type={showToken ? 'text' : 'password'}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSave() }}
            placeholder="vercel_xxxxxxxxxxxxxxxxxxxx"
            autoComplete="off"
            spellCheck={false}
            className="input w-full h-10 px-3.5 pr-20 text-sm font-mono"
          />
          <button
            type="button"
            onClick={() => setShowToken((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs text-fg-tertiary transition-colors hover:text-fg-secondary"
          >
            {showToken ? 'Hide' : 'Show'}
          </button>
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={handleSave} isLoading={saving} disabled={!token.trim()}>
            Save token
          </Button>
          <Button variant="ghost" size="sm" onClick={handleRemoveToken}>
            Remove stored token
          </Button>
        </div>
      </Surface>
    </div>
  )
}

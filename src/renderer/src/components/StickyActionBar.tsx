import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { ChangePlan } from '@shared/types'
import { Button } from './Button'

export interface StickyActionBarProps {
  plan: ChangePlan | null
  isPlanning: boolean
  isApplying: boolean
  onApply: () => void
  onReset: () => void
}

function summarize(plan: ChangePlan): string {
  const create = plan.filesToCreate.length
  const modify = plan.filesToModify.length
  const move = plan.filesToMove.length
  const total = create + modify + move
  if (total === 0) return 'No changes to apply'
  const parts: string[] = []
  if (create > 0) parts.push(`${create} file${create === 1 ? '' : 's'} to create`)
  if (modify > 0) parts.push(`${modify} to update`)
  if (move > 0) parts.push(`${move} to rename`)
  return parts.join(', ')
}

export function StickyActionBar({ plan, isPlanning, isApplying, onApply, onReset }: StickyActionBarProps) {
  const hasContent = plan && (plan.filesToCreate.length > 0 || plan.filesToModify.length > 0 || plan.filesToMove.length > 0)
  const visible = !isPlanning && !!plan

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          className="sticky bottom-0 z-30 flex items-center justify-between gap-4 border-t border-border bg-white/95 px-6 py-3.5 shadow-bar backdrop-blur-sm lg:px-8"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] text-fg-secondary">
              {hasContent ? (
                <>
                  <span className="font-medium text-fg-primary">{summarize(plan!)}</span>
                  {' '}
                  <span className="text-fg-tertiary">will be updated</span>
                </>
              ) : (
                <span className="text-fg-tertiary">No changes needed — colors match existing setup.</span>
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onReset} disabled={isApplying || !hasContent}>
              Reset
            </Button>
            <Button
              variant="primary"
              size="lg"
              onClick={onApply}
              isLoading={isApplying}
              disabled={!hasContent || isApplying}
            >
              Apply favicons
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

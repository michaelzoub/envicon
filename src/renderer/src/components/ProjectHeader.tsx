import React from 'react'
import type { ProjectSnapshot, DetectionResult } from '@shared/types'
import { Button } from './Button'

export interface ProjectHeaderProps {
  project: ProjectSnapshot
  detection: DetectionResult
  onChangeProject: () => void
  onOpenInFinder: () => void
}

export function ProjectHeader({ project, detection, onChangeProject, onOpenInFinder }: ProjectHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h2 className="truncate text-lg font-semibold tracking-[-0.015em] text-fg-primary">
          {project.displayName}
        </h2>
        <button
          type="button"
          onClick={onOpenInFinder}
          className="block max-w-full truncate rounded text-xs text-fg-tertiary transition-colors duration-140 hover:text-fg-secondary"
          title={project.rootPath}
        >
          {project.rootPath}
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="rounded-[5px] bg-bg-secondary px-2 py-1 text-[11px] font-medium text-fg-secondary">
          {detection.displayName}
        </span>
        <Button variant="secondary" size="sm" onClick={onChangeProject}>
          Change
        </Button>
      </div>
    </div>
  )
}

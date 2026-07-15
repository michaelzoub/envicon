import React from 'react'
import type { StoredProject } from '@shared/types'
import { Button } from './Button'
import { ProjectRow } from './ProjectRow'
import { Skeleton } from './Skeleton'
import { Surface } from './Surface'

export interface ProjectPickerProps {
  recentProjects: StoredProject[]
  loading: boolean
  onChooseProject: () => void
  onOpenRecent: (path: string) => void
}

export function ProjectPicker({ recentProjects, loading, onChooseProject, onOpenRecent }: ProjectPickerProps) {
  return (
    <div className="mx-auto w-full max-w-[800px] px-6 pb-16 pt-10 lg:px-8">
      <div className="space-y-8">
        <div className="space-y-2.5">
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-fg-primary">
            Environment favicons
          </h1>
          <p className="max-w-[52ch] text-sm leading-relaxed text-fg-secondary">
            Give development and staging builds a distinct favicon so every tab is
            instantly recognizable. Production stays untouched.
          </p>
        </div>

        <div>
          <Button variant="primary" size="lg" onClick={onChooseProject}>
            <svg className="h-4 w-4 -ml-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
            Choose project
          </Button>
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-fg-primary">Recent projects</h2>
          {loading ? (
            <div className="space-y-2" aria-label="Loading recent projects">
              <Skeleton className="h-[52px] w-full" />
              <Skeleton className="h-[52px] w-full" />
              <Skeleton className="h-[52px] w-full" />
            </div>
          ) : recentProjects.length === 0 ? (
            <Surface padding="lg" className="text-center">
              <p className="text-sm text-fg-secondary">No recent projects yet.</p>
              <p className="mt-1 text-[13px] text-fg-tertiary">
                Projects you open will show up here for quick access.
              </p>
            </Surface>
          ) : (
            <Surface padding="none" className="overflow-hidden">
              <ul className="p-1">
                {recentProjects.map((project) => (
                  <li key={project.canonicalPath}>
                    <ProjectRow project={project} onOpen={onOpenRecent} />
                  </li>
                ))}
              </ul>
            </Surface>
          )}
        </div>
      </div>
    </div>
  )
}

import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { VercelTeam, VercelProject, VercelEnvVar, VercelCustomEnvironment } from '@shared/types'
import { VercelTokenInput } from './VercelTokenInput'
import { VercelSelect } from './VercelSelect'
import { VercelEnvList } from './VercelEnvList'
import { VercelEnvFormDialog } from './VercelEnvFormDialog'

type PanelState = 'token' | 'loading-teams' | 'select-team' | 'loading-projects' | 'select-project' | 'loading-envs' | 'env-list'

const pageTransition = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
}

export function VercelPanel() {
  const [panelState, setPanelState] = React.useState<PanelState>('token')
  const [error, setError] = React.useState<string | null>(null)
  const [teams, setTeams] = React.useState<VercelTeam[]>([])
  const [selectedTeam, setSelectedTeam] = React.useState<VercelTeam | null>(null)
  const [projects, setProjects] = React.useState<VercelProject[]>([])
  const [selectedProject, setSelectedProject] = React.useState<VercelProject | null>(null)
  const [customEnvironments, setCustomEnvironments] = React.useState<VercelCustomEnvironment[]>([])
  const [envVars, setEnvVars] = React.useState<VercelEnvVar[]>([])
  const [refreshing, setRefreshing] = React.useState(false)
  const [showForm, setShowForm] = React.useState(false)
  const [editingVar, setEditingVar] = React.useState<VercelEnvVar | null>(null)

  React.useEffect(() => {
    checkToken()
  }, [])

  const checkToken = async () => {
    try {
      const hasToken = await window.envicon.vercelHasToken()
      if (hasToken) {
        await loadTeams()
      } else {
        setPanelState('token')
      }
    } catch (err: any) {
      setError(String(err?.message ?? err))
      setPanelState('token')
    }
  }

  const loadTeams = async () => {
    setPanelState('loading-teams')
    setError(null)
    try {
      const result = await window.envicon.vercelListTeams()
      setTeams(result)
      if (result.length === 0) {
        setError('No teams found for this token.')
        setPanelState('token')
      } else if (result.length === 1) {
        setSelectedTeam(result[0])
        await loadProjects(result[0])
      } else {
        setPanelState('select-team')
      }
    } catch (err: any) {
      setError(String(err?.message ?? err))
      setPanelState('token')
    }
  }

  const handleTeamSelect = async (team: VercelTeam) => {
    setSelectedTeam(team)
    await loadProjects(team)
  }

  const loadProjects = async (team: VercelTeam) => {
    setPanelState('loading-projects')
    setError(null)
    try {
      const result = await window.envicon.vercelListProjects(team.id)
      setProjects(result)
      if (result.length === 0) {
        setError('No projects found in this team.')
        setPanelState('select-team')
      } else {
        setPanelState('select-project')
      }
    } catch (err: any) {
      setError(String(err?.message ?? err))
      setPanelState('select-team')
    }
  }

  const handleProjectSelect = async (project: VercelProject) => {
    setSelectedProject(project)
    await loadEnvVars(project)
  }

  const loadEnvVars = async (project: VercelProject) => {
    if (!selectedTeam) return
    setPanelState('loading-envs')
    setError(null)
    try {
      const detail = await window.envicon.vercelGetProjectDetail(project.id, selectedTeam.id)
      setCustomEnvironments(detail.customEnvironments)
      const vars = await window.envicon.vercelListEnvVars(project.id, selectedTeam.id)
      setEnvVars(vars)
      setPanelState('env-list')
    } catch (err: any) {
      setError(String(err?.message ?? err))
      setPanelState('select-project')
    }
  }

  const refreshEnvVars = async () => {
    if (!selectedProject || !selectedTeam) return
    setRefreshing(true)
    try {
      const vars = await window.envicon.vercelListEnvVars(selectedProject.id, selectedTeam.id)
      setEnvVars(vars)
    } catch (err: any) {
      setError(String(err?.message ?? err))
    } finally {
      setRefreshing(false)
    }
  }

  const handleTokenSaved = async () => {
    await loadTeams()
  }

  const handleTokenRemoved = () => {
    setSelectedTeam(null)
    setSelectedProject(null)
    setTeams([])
    setProjects([])
    setEnvVars([])
    setCustomEnvironments([])
    setPanelState('token')
  }

  const handleChangeTeam = () => {
    setSelectedProject(null)
    setProjects([])
    setEnvVars([])
    setCustomEnvironments([])
    if (teams.length === 1) {
      setPanelState('select-project')
    } else {
      setPanelState('select-team')
    }
  }

  const handleChangeProject = () => {
    setSelectedProject(null)
    setEnvVars([])
    setCustomEnvironments([])
    setPanelState('select-project')
  }

  const handleAddClick = () => {
    setEditingVar(null)
    setShowForm(true)
  }

  const handleEditClick = (envVar: VercelEnvVar) => {
    setEditingVar(envVar)
    setShowForm(true)
  }

  const handleDeleteClick = async (envVar: VercelEnvVar) => {
    if (!selectedProject || !selectedTeam) return
    const confirmed = window.confirm(
      `Delete environment variable "${envVar.key}"?\n\nThis action cannot be undone.`
    )
    if (!confirmed) return
    try {
      await window.envicon.vercelDeleteEnvVar(selectedProject.id, selectedTeam.id, envVar.id)
      await refreshEnvVars()
    } catch (err: any) {
      setError(String(err?.message ?? err))
    }
  }

  const handleFormSubmit = async (key: string, value: string, type: 'encrypted' | 'plain', target: string[], customEnvironmentIds: string[]) => {
    if (!selectedProject || !selectedTeam) return
    if (editingVar) {
      await window.envicon.vercelUpdateEnvVar(selectedProject.id, selectedTeam.id, editingVar.id, {
        key, value, type, target: target as any, customEnvironmentIds
      })
    } else {
      await window.envicon.vercelCreateEnvVar(selectedProject.id, selectedTeam.id, {
        key, value, type, target: target as any, customEnvironmentIds
      })
    }
    setShowForm(false)
    setEditingVar(null)
    await refreshEnvVars()
  }

  return (
    <>
      {error && (
        <div className="mx-auto w-full max-w-[640px] px-6 pt-6 lg:px-8">
          <div className="mb-2 flex items-start gap-2 rounded-card border border-red-200 bg-red-50 p-3">
            <svg className="mt-0.5 h-4 w-4 shrink-0 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
            <p className="flex-1 text-xs text-red-600">{error}</p>
            <button type="button" onClick={() => setError(null)} className="text-xs text-red-400 transition-colors hover:text-red-600">Dismiss</button>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {panelState === 'token' && (
          <motion.div key="token" {...pageTransition}>
            <VercelTokenInput onSaved={handleTokenSaved} />
          </motion.div>
        )}

        {(panelState === 'loading-teams' || panelState === 'loading-projects' || panelState === 'loading-envs') && (
          <motion.div key="loading" {...pageTransition} className="mx-auto flex w-full max-w-xl flex-col items-center justify-center pt-32 pb-12 px-6 text-center space-y-4">
            <svg className="h-5 w-5 animate-spin text-fg-tertiary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="text-sm text-fg-secondary">
              {panelState === 'loading-teams' && 'Loading teams…'}
              {panelState === 'loading-projects' && 'Loading projects…'}
              {panelState === 'loading-envs' && 'Loading environment variables…'}
            </p>
          </motion.div>
        )}

        {panelState === 'select-team' && (
          <motion.div key="select-team" {...pageTransition}>
            <VercelSelect
              title="Select a team"
              subtitle="Choose the Vercel team scope to manage projects."
              items={teams.map((t) => ({ id: t.id, label: t.name, sublabel: t.slug }))}
              onSelect={handleTeamSelect}
              onTokenRemove={handleTokenRemoved}
            />
          </motion.div>
        )}

        {panelState === 'select-project' && (
          <motion.div key="select-project" {...pageTransition}>
            <VercelSelect
              title="Select a project"
              subtitle={`Projects in ${selectedTeam?.name ?? 'team'}.`}
              items={projects.map((p) => ({ id: p.id, label: p.name, sublabel: p.framework ?? undefined }))}
              onSelect={handleProjectSelect}
              onBack={selectedTeam && teams.length > 1 ? handleChangeTeam : undefined}
            />
          </motion.div>
        )}

        {panelState === 'env-list' && selectedProject && (
          <motion.div key="env-list" {...pageTransition}>
            <VercelEnvList
              projectName={selectedProject.name}
              envVars={envVars}
              customEnvironments={customEnvironments}
              onAdd={handleAddClick}
              onEdit={handleEditClick}
              onDelete={handleDeleteClick}
              onRefresh={refreshEnvVars}
              onBack={handleChangeProject}
              refreshing={refreshing}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {showForm && (
        <VercelEnvFormDialog
          envVar={editingVar}
          customEnvironments={customEnvironments}
          onSubmit={handleFormSubmit}
          onClose={() => { setShowForm(false); setEditingVar(null) }}
        />
      )}
    </>
  )
}

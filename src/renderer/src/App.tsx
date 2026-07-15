import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type {
  ProjectSnapshot,
  DetectionResult,
  ProjectIntegration,
  ChangePlan,
  ApplyResult,
  StoredProject,
  CustomizationOptions,
  RevertResult,
  NormalizedEnv
} from '@shared/types'
import { DEFAULT_CUSTOMIZATION, DEFAULT_DEV_COLOR, DEFAULT_PREVIEW_COLOR } from '@shared/constants'
import { getEnvLabelChar } from '@shared/env'
import { ProjectPicker } from './components/ProjectPicker'
import { ProjectHeader } from './components/ProjectHeader'
import { FileCandidateSelector } from './components/FileCandidateSelector'
import { EnvironmentConfigurator } from './components/EnvironmentConfigurator'
import { PreviewPanel } from './components/PreviewPanel'
import { StickyActionBar } from './components/StickyActionBar'
import { AppliedState } from './components/AppliedState'
import { ErrorState } from './components/ErrorState'
import { SegmentedControl } from './components/SegmentedControl'
import { GeneratedFavicon } from './components/GeneratedFavicon'
import { Button } from './components/Button'
import { Toast, type ToastData } from './components/Toast'
import { VercelPanel } from './components/vercel/VercelPanel'
import { OverflowMenu } from './components/OverflowMenu'

type AppState = 'empty' | 'analyzing' | 'configured' | 'applied' | 'error'
type View = 'favicons' | 'vercel'
type ConfigEnv = 'development' | 'preview'

function makeProjectSnapshot(rootPath: string): ProjectSnapshot {
  return {
    rootPath,
    canonicalPath: rootPath.replace(/\/+$/, ''),
    displayName: rootPath.split('/').pop() || rootPath,
    packageManager: null,
    hasPackageJson: false,
    dependencies: {},
    devDependencies: {},
    lockfile: null,
    directoryStructure: [],
    configFiles: [],
    isGitRepo: false
  }
}

function makeCustomization(): CustomizationOptions {
  return { ...DEFAULT_CUSTOMIZATION }
}

const pageTransition = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
}

export default function App() {
  const [view, setView] = React.useState<View>('favicons')
  const [appState, setAppState] = React.useState<AppState>('empty')
  const [projectPath, setProjectPath] = React.useState<string | null>(null)
  const [projectSnapshot, setProjectSnapshot] = React.useState<ProjectSnapshot | null>(null)
  const [detection, setDetection] = React.useState<DetectionResult | null>(null)
  const [integration, setIntegration] = React.useState<ProjectIntegration | null>(null)
  const [faviconSource, setFaviconSource] = React.useState<string | null>(null)
  const [devColor, setDevColor] = React.useState(DEFAULT_DEV_COLOR)
  const [previewColor, setPreviewColor] = React.useState(DEFAULT_PREVIEW_COLOR)
  const [customization, setCustomization] = React.useState<CustomizationOptions>(makeCustomization())
  const [plan, setPlan] = React.useState<ChangePlan | null>(null)
  const [planLoading, setPlanLoading] = React.useState(false)
  const [applyResult, setApplyResult] = React.useState<ApplyResult | null>(null)
  const [recentProjects, setRecentProjects] = React.useState<StoredProject[]>([])
  const [recentLoading, setRecentLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [appVersion, setAppVersion] = React.useState('')
  const [configEnv, setConfigEnv] = React.useState<ConfigEnv>('development')
  const [isApplying, setIsApplying] = React.useState(false)
  const [toast, setToast] = React.useState<ToastData | null>(null)
  const [launchAtLogin, setLaunchAtLogin] = React.useState(false)
  const planTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const toastIdRef = React.useRef(0)

  React.useEffect(() => {
    window.envicon.getAppVersion().then(setAppVersion).catch(() => setAppVersion(''))
    window.envicon.getLaunchAtLogin().then(setLaunchAtLogin).catch(() => setLaunchAtLogin(false))
    loadRecentProjects()
  }, [])

  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (appState === 'error') {
          resetToEmpty()
        }
        // Always close the menu-bar panel on Escape
        window.envicon.closePanel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [appState])

  const showToast = React.useCallback((title: string, description: string, variant: 'success' | 'error' = 'success') => {
    toastIdRef.current += 1
    setToast({ id: toastIdRef.current, title, description, variant })
  }, [])

  const loadRecentProjects = async () => {
    setRecentLoading(true)
    try {
      const projects = await window.envicon.getRecentProjects()
      setRecentProjects(projects)
    } catch {
      setRecentProjects([])
    } finally {
      setRecentLoading(false)
    }
  }

  const resetToEmpty = () => {
    setAppState('empty')
    setProjectPath(null)
    setProjectSnapshot(null)
    setDetection(null)
    setIntegration(null)
    setFaviconSource(null)
    setDevColor(DEFAULT_DEV_COLOR)
    setPreviewColor(DEFAULT_PREVIEW_COLOR)
    setCustomization(makeCustomization())
    setPlan(null)
    setPlanLoading(false)
    setApplyResult(null)
    setError(null)
    setConfigEnv('development')
    loadRecentProjects()
  }

  const setErrorState = (message: string) => {
    setError(message)
    setAppState('error')
  }

  const handleChooseProject = async () => {
    try {
      const path = await window.envicon.selectProject()
      if (!path) return
      await openProject(path)
    } catch (err: any) {
      setErrorState(String(err?.message ?? err))
    }
  }

  const handleOpenRecent = async (path: string) => {
    await openProject(path)
  }

  const openProject = async (path: string) => {
    setAppState('analyzing')
    setError(null)
    setProjectPath(path)
    setPlan(null)

    try {
      const snapshot = makeProjectSnapshot(path)
      setProjectSnapshot(snapshot)

      const detectionResult = await window.envicon.analyzeProject(path)
      setDetection(detectionResult)

      let integrationResult: ProjectIntegration | null = null
      try {
        integrationResult = await window.envicon.inspectProject(path)
        setIntegration(integrationResult)
      } catch {
        setIntegration(null)
      }

      const saved = await window.envicon.getProjectSettings(snapshot.canonicalPath)
      if (saved) {
        setDevColor(saved.devColor)
        setPreviewColor(saved.previewColor)
        setCustomization(saved.customization)
        if (saved.faviconSource) {
          setFaviconSource(saved.faviconSource)
        } else if (detectionResult.faviconSource) {
          setFaviconSource(detectionResult.faviconSource)
        }
      } else {
        const detected = detectionResult.faviconSource ?? integrationResult?.faviconSource ?? null
        setFaviconSource(detected)
      }

      setAppState('configured')
    } catch (err: any) {
      setErrorState(String(err?.message ?? err))
    }
  }

  React.useEffect(() => {
    if (appState !== 'configured' || !projectSnapshot || !detection || !faviconSource) {
      return
    }

    if (planTimerRef.current) {
      clearTimeout(planTimerRef.current)
    }

    setPlanLoading(true)

    planTimerRef.current = setTimeout(async () => {
      if (!projectSnapshot || !detection || !faviconSource) {
        setPlanLoading(false)
        return
      }

      const input = {
        project: projectSnapshot,
        integration: integration || {
          frameworkId: detection.frameworkId,
          layoutFile: null,
          documentFile: null,
          htmlFile: null,
          metadataExports: [],
          existingIcons: [],
          faviconSource: faviconSource,
          faviconFormat: 'unknown',
          needsMigration: false,
          migrationDetails: []
        },
        detection,
        devColor,
        previewColor,
        customization,
        faviconSourcePath: faviconSource
      }

      try {
        const nextPlan = await window.envicon.planChanges(input)
        setPlan(nextPlan)
      } catch {
        // Keep old plan
      } finally {
        setPlanLoading(false)
      }
    }, 300)

    return () => {
      if (planTimerRef.current) {
        clearTimeout(planTimerRef.current)
      }
    }
  }, [appState, projectSnapshot, detection, integration, faviconSource, devColor, previewColor, customization])

  const handleFaviconSelect = (path: string) => {
    setFaviconSource(path)
  }

  const handleChooseImageManually = async () => {
    try {
      const path = await window.envicon.selectImage()
      if (path) {
        setFaviconSource(path)
      }
    } catch (err: any) {
      setErrorState(String(err?.message ?? err))
    }
  }

  const handleApply = async () => {
    if (!projectSnapshot || !detection || !faviconSource) {
      setErrorState('Unable to apply changes. Configuration is incomplete.')
      return
    }

    const input = {
      project: projectSnapshot,
      integration: integration || {
        frameworkId: detection.frameworkId,
        layoutFile: null,
        documentFile: null,
        htmlFile: null,
        metadataExports: [],
        existingIcons: [],
        faviconSource: faviconSource,
        faviconFormat: 'unknown',
        needsMigration: false,
        migrationDetails: []
      },
      detection,
      devColor,
      previewColor,
      customization,
      faviconSourcePath: faviconSource
    }

    setIsApplying(true)
    try {
      const result = await window.envicon.applyChanges(input)
      setApplyResult(result)
      if (result.success && projectSnapshot) {
        await window.envicon.saveProjectSettings({
          canonicalPath: projectSnapshot.canonicalPath,
          displayName: projectSnapshot.displayName,
          framework: detection?.frameworkId ?? '',
          faviconSource,
          devColor,
          previewColor,
          customization,
          lastApplied: new Date().toISOString(),
          lastOpened: new Date().toISOString()
        })
        const fileCount = result.createdFiles.length + result.modifiedFiles.length
        showToast('Favicons applied', `${fileCount} file${fileCount === 1 ? '' : 's'} updated successfully.`, 'success')
      }
      if (!result.success) {
        showToast('Some issues occurred', result.errors.join('\n') || 'See details below.', 'error')
      }
      setIsApplying(false)
      setAppState('applied')
    } catch (err: any) {
      setIsApplying(false)
      setErrorState(String(err?.message ?? err))
    }
  }

  const handleReset = () => {
    setDevColor(DEFAULT_DEV_COLOR)
    setPreviewColor(DEFAULT_PREVIEW_COLOR)
    setCustomization(makeCustomization())
  }

  const handleRevert = async () => {
    if (!projectPath) return
    try {
      const result: RevertResult = await window.envicon.revertChanges(projectPath)
      if (result.success) {
        showToast('Changes reverted', 'Your project has been restored to its previous state.')
        setAppState('configured')
      } else {
        setErrorState(result.errors.join('\n') || 'Revert failed.')
      }
    } catch (err: any) {
      setErrorState(String(err?.message ?? err))
    }
  }

  const handleOpenInFinder = () => {
    if (projectPath) {
      window.envicon.openInFinder(projectPath).catch(() => {})
    }
  }

  const handleModifySettings = () => {
    setAppState('configured')
  }

  const handleToggleLaunchAtLogin = async () => {
    const next = !launchAtLogin
    setLaunchAtLogin(next)
    try {
      await window.envicon.setLaunchAtLogin(next)
    } catch {
      setLaunchAtLogin(!next)
    }
  }

  const handleQuit = () => {
    window.envicon.quitApp()
  }

  const hasProject = appState !== 'empty' && appState !== 'analyzing' && projectPath
  const currentColor = configEnv === 'development' ? devColor : previewColor
  const currentColorChange = configEnv === 'development' ? setDevColor : setPreviewColor

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-fg-primary">
      {/* Header / app shell */}
      <header className="sticky top-0 z-40 flex h-[60px] shrink-0 items-center justify-between border-b border-border bg-white px-5 lg:px-6">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-fg-primary">
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-white" fill="currentColor" aria-hidden="true">
                <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="8" cy="8" r="2.5" />
              </svg>
            </div>
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-fg-primary">Envicon</span>
          </div>
          {appVersion && <span className="text-[11px] text-fg-tertiary">v{appVersion}</span>}
        </div>

        <SegmentedControl
          ariaLabel="Primary navigation"
          value={view}
          onChange={(v) => setView(v)}
          options={[
            { value: 'favicons', label: 'Favicons' },
            { value: 'vercel', label: 'Vercel' }
          ]}
        />

        <div className="flex items-center gap-2">
          {view === 'favicons' && hasProject && projectSnapshot && (
            <>
              <span className="hidden truncate text-xs text-fg-secondary sm:inline max-w-[180px]">
                {projectSnapshot.displayName}
              </span>
              <Button variant="secondary" size="sm" onClick={resetToEmpty}>
                New project
              </Button>
            </>
          )}
          <OverflowMenu
            launchAtLogin={launchAtLogin}
            onToggleLaunchAtLogin={handleToggleLaunchAtLogin}
            onQuit={handleQuit}
          />
        </div>
      </header>

      {/* Main content */}
      <main className="flex flex-1 flex-col overflow-y-auto">
        {view === 'vercel' ? (
          <VercelPanel />
        ) : (
          <>
            <div aria-live="polite" aria-atomic="true" className="sr-only">
              {error ? error : appState === 'analyzing' ? 'Analyzing project' : appState === 'applied' ? 'Changes applied' : ''}
            </div>

            <AnimatePresence mode="wait">
              {appState === 'empty' && (
                <motion.div key="empty" {...pageTransition} className="flex flex-1 flex-col">
                  <ProjectPicker
                    recentProjects={recentProjects}
                    loading={recentLoading}
                    onChooseProject={handleChooseProject}
                    onOpenRecent={handleOpenRecent}
                  />
                </motion.div>
              )}

              {appState === 'analyzing' && (
                <motion.div
                  key="analyzing"
                  {...pageTransition}
                  className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center pb-12 pt-32 px-6 text-center space-y-4"
                >
                  <svg className="h-5 w-5 animate-spin text-fg-tertiary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <p className="text-sm text-fg-secondary">Analyzing project…</p>
                </motion.div>
              )}

              {appState === 'configured' && projectSnapshot && detection && (
                <motion.div key="configured" {...pageTransition} className="flex flex-1 flex-col">
                  <div className="mx-auto w-full max-w-[1200px] flex-1 px-6 pb-24 pt-6 lg:px-8">
                    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_380px]">
                      {/* Main column */}
                      <div className="flex flex-col gap-6 min-w-0">
                        <ProjectHeader
                          project={projectSnapshot}
                          detection={detection}
                          onChangeProject={resetToEmpty}
                          onOpenInFinder={handleOpenInFinder}
                        />

                        <FileCandidateSelector
                          candidates={detection.faviconCandidates}
                          selectedPath={faviconSource}
                          onSelect={handleFaviconSelect}
                          onChooseManually={handleChooseImageManually}
                        />

                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-4">
                            <h3 className="text-base font-semibold tracking-[-0.01em] text-fg-primary">
                              Environment configuration
                            </h3>
                            <SegmentedControl
                              size="sm"
                              ariaLabel="Environment editor"
                              value={configEnv}
                              onChange={(v) => setConfigEnv(v as ConfigEnv)}
                              options={[
                                { value: 'development', label: 'Development' },
                                { value: 'preview', label: 'Staging' }
                              ]}
                            />
                          </div>

                          <div className="flex items-center gap-2 pb-1">
                            <EnvPreviewChip
                              env="development"
                              color={devColor}
                              faviconSourcePath={faviconSource}
                              customization={customization}
                              active={configEnv === 'development'}
                              onClick={() => setConfigEnv('development')}
                            />
                            <EnvPreviewChip
                              env="preview"
                              color={previewColor}
                              faviconSourcePath={faviconSource}
                              customization={customization}
                              active={configEnv === 'preview'}
                              onClick={() => setConfigEnv('preview')}
                            />
                          </div>

                          <EnvironmentConfigurator
                            env={configEnv}
                            color={currentColor}
                            onColorChange={currentColorChange}
                            customization={customization}
                            onCustomizationChange={setCustomization}
                            faviconSourcePath={faviconSource}
                            disabled={isApplying}
                          />
                        </div>
                      </div>

                      {/* Preview column */}
                      <div className="xl:sticky xl:top-[84px] xl:self-start">
                        <PreviewPanel
                          faviconSourcePath={faviconSource}
                          devColor={devColor}
                          previewColor={previewColor}
                          customization={customization}
                          siteName={projectSnapshot.displayName}
                          plan={plan}
                        />
                      </div>
                    </div>
                  </div>

                  <StickyActionBar
                    plan={plan}
                    isPlanning={planLoading}
                    isApplying={isApplying}
                    onApply={handleApply}
                    onReset={handleReset}
                  />
                </motion.div>
              )}

              {appState === 'applied' && applyResult && projectPath && (
                <motion.div key="applied" {...pageTransition} className="flex flex-1 flex-col">
                  <AppliedState
                    result={applyResult}
                    projectPath={projectPath}
                    plan={plan}
                    onOpenProject={handleOpenInFinder}
                    onRevert={handleRevert}
                    onModifySettings={handleModifySettings}
                  />
                </motion.div>
              )}

              {appState === 'error' && error && (
                <motion.div key="error" {...pageTransition} className="flex flex-1 flex-col">
                  <ErrorState
                    message={error}
                    onReset={resetToEmpty}
                    onRetry={projectPath ? () => openProject(projectPath) : undefined}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

function EnvPreviewChip({
  env,
  color,
  faviconSourcePath,
  customization,
  active,
  onClick
}: {
  env: NormalizedEnv
  color: string
  faviconSourcePath: string | null
  customization: CustomizationOptions
  active: boolean
  onClick: () => void
}) {
  const labelChar = getEnvLabelChar(env)
  const label = env === 'development' ? 'Dev' : 'Staging'

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        'flex items-center gap-2 rounded-control px-2.5 py-1.5 transition-[background-color,box-shadow] duration-140',
        active ? 'bg-white shadow-[0_0_0_1px_rgba(18,18,22,0.06),0_1px_2px_rgba(18,18,22,0.07)]' : 'hover:bg-bg-hover'
      ].join(' ')}
    >
      <GeneratedFavicon
        faviconSourcePath={faviconSourcePath}
        color={color}
        customization={customization}
        labelChar={labelChar}
        size={20}
        alt={`${label} favicon`}
      />
      <span className="text-[13px] font-medium text-fg-secondary">{label}</span>
    </button>
  )
}

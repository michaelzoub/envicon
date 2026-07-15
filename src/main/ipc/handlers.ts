import { ipcMain, dialog, shell, BrowserWindow, app } from 'electron'
import { join } from 'path'
import { APP_VERSION } from '@shared/constants'
import { IPC_CHANNELS } from './channels'
import { analyzeProject, createProjectSnapshot } from '../project/detector'
import { getRecentProjects, getProjectSettings, saveProjectSettings } from '../project/persistence'
import { getGitStatus } from '../git/status'
import { getAdapter } from '../../adapters/registry'
import sharp from 'sharp'
import { generatePreviewBuffer } from '../../image/generator'
import { decodeImage } from '../../image/decoder'
import { loadRecoveryRecord, rollbackFiles, deleteRecoveryRecord } from '../../planning/recovery'
import { analyzeProjectSchema, previewParamsSchema, applyInputSchema, revertSchema, readImageSchema } from '@shared/schemas'
import {
  vercelTokenSchema,
  vercelListProjectsSchema,
  vercelProjectDetailSchema,
  vercelListEnvVarsSchema,
  vercelCreateEnvVarSchema,
  vercelUpdateEnvVarSchema,
  vercelDeleteEnvVarSchema
} from '@shared/schemas'
import type { ApplyInput, StoredProject, ProjectSnapshot, VercelEnvVarInput } from '@shared/types'
import * as vercelApi from '../vercel/client'
import { saveVercelToken, getVercelToken, hasVercelToken, deleteVercelToken } from '../vercel/persistence'
import { setDialogActive, hidePanel } from '../tray'

// E2E override for project selection
let e2eProjectPath: string | null = null

export function setE2EProjectPath(path: string | null): void {
  e2eProjectPath = path
}

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.SELECT_PROJECT, async () => {
    if (e2eProjectPath) {
      const path = e2eProjectPath
      e2eProjectPath = null // Reset after use
      return path
    }
    setDialogActive(true)
    try {
      const result = await dialog.showOpenDialog({
        properties: ['openDirectory']
      })
      if (result.canceled || result.filePaths.length === 0) {
        return null
      }
      return result.filePaths[0]
    } finally {
      // Delay clearing the flag so the panel can regain focus before blur fires
      setTimeout(() => setDialogActive(false), 300)
    }
  })

  ipcMain.handle(IPC_CHANNELS.SELECT_IMAGE, async () => {
    if (e2eProjectPath) {
      const path = e2eProjectPath
      e2eProjectPath = null
      return path
    }
    setDialogActive(true)
    try {
      const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        filters: [
          { name: 'Images', extensions: ['png', 'svg', 'ico', 'jpg', 'jpeg'] }
        ]
      })
      if (result.canceled || result.filePaths.length === 0) {
        return null
      }
      return result.filePaths[0]
    } finally {
      setTimeout(() => setDialogActive(false), 300)
    }
  })

  ipcMain.handle(IPC_CHANNELS.ANALYZE_PROJECT, async (_event, path: string) => {
    const parsed = analyzeProjectSchema.safeParse({ path })
    if (!parsed.success) {
      throw new Error(`Invalid project path: ${parsed.error.message}`)
    }
    return analyzeProject(parsed.data.path)
  })

  ipcMain.handle(IPC_CHANNELS.INSPECT_PROJECT, async (_event, path: string) => {
    const parsed = analyzeProjectSchema.safeParse({ path })
    if (!parsed.success) {
      throw new Error(`Invalid project path: ${parsed.error.message}`)
    }
    const detection = await analyzeProject(parsed.data.path)
    const snapshot = await createProjectSnapshot(parsed.data.path)
    const adapter = getAdapter(detection.frameworkId)
    if (!adapter) {
      throw new Error(`No adapter found for framework: ${detection.frameworkId}`)
    }
    return adapter.inspect(snapshot)
  })

  ipcMain.handle(IPC_CHANNELS.GENERATE_PREVIEW, async (_event, params: any) => {
    const parsed = previewParamsSchema.safeParse(params)
    if (!parsed.success) {
      throw new Error(`Invalid preview params: ${parsed.error.message}`)
    }
    const buffer = await generatePreviewBuffer(
      parsed.data.faviconSourcePath,
      parsed.data.color,
      parsed.data.customization,
      parsed.data.size,
      parsed.data.labelChar
    )
    return buffer.toString('base64')
  })

  ipcMain.handle(IPC_CHANNELS.READ_IMAGE, async (_event, path: string, size: number) => {
    const parsed = readImageSchema.safeParse({ path, size })
    if (!parsed.success) {
      throw new Error(`Invalid image params: ${parsed.error.message}`)
    }
    const decoded = await decodeImage(parsed.data.path)
    const buffer = await sharp(decoded.buffer)
      .resize(parsed.data.size, parsed.data.size, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png()
      .toBuffer()
    return buffer.toString('base64')
  })

  ipcMain.handle(IPC_CHANNELS.PLAN_CHANGES, async (_event, input: ApplyInput) => {
    const parsed = applyInputSchema.safeParse(input)
    if (!parsed.success) {
      throw new Error(`Invalid apply input: ${parsed.error.message}`)
    }
    const adapter = getAdapter(parsed.data.detection.frameworkId)
    if (!adapter) {
      throw new Error(`No adapter found for framework: ${parsed.data.detection.frameworkId}`)
    }
    return adapter.plan(parsed.data as ApplyInput)
  })

  ipcMain.handle(IPC_CHANNELS.APPLY_CHANGES, async (_event, input: ApplyInput) => {
    const parsed = applyInputSchema.safeParse(input)
    if (!parsed.success) {
      throw new Error(`Invalid apply input: ${parsed.error.message}`)
    }
    const adapter = getAdapter(parsed.data.detection.frameworkId)
    if (!adapter) {
      throw new Error(`No adapter found for framework: ${parsed.data.detection.frameworkId}`)
    }

    // Create the snapshot and integration
    const snapshot = await createProjectSnapshot(parsed.data.project.rootPath)
    const detection = await analyzeProject(parsed.data.project.rootPath)
    const integration = await adapter.inspect(snapshot)

    const fullInput: ApplyInput = {
      ...parsed.data,
      project: snapshot,
      integration,
      detection
    } as ApplyInput

    const plan = await adapter.plan(fullInput)
    return adapter.apply(plan, fullInput)
  })

  ipcMain.handle(IPC_CHANNELS.VERIFY_PROJECT, async (_event, path: string) => {
    const parsed = analyzeProjectSchema.safeParse({ path })
    if (!parsed.success) {
      throw new Error(`Invalid project path: ${parsed.error.message}`)
    }
    const detection = await analyzeProject(parsed.data.path)
    const snapshot = await createProjectSnapshot(parsed.data.path)
    const adapter = getAdapter(detection.frameworkId)
    if (!adapter) {
      throw new Error(`No adapter found for framework: ${detection.frameworkId}`)
    }
    return adapter.verify(snapshot)
  })

  ipcMain.handle(IPC_CHANNELS.REVERT_CHANGES, async (_event, projectPath: string) => {
    const parsed = revertSchema.safeParse({ projectPath })
    if (!parsed.success) {
      throw new Error(`Invalid project path: ${parsed.error.message}`)
    }
    const record = await loadRecoveryRecord(parsed.data.projectPath)
    if (!record) {
      throw new Error('No recovery record found for this project')
    }
    const result = await rollbackFiles(record)
    await deleteRecoveryRecord(parsed.data.projectPath)
    return result
  })

  ipcMain.handle(IPC_CHANNELS.GET_RECENT_PROJECTS, async () => {
    return getRecentProjects()
  })

  ipcMain.handle(IPC_CHANNELS.GET_PROJECT_SETTINGS, async (_event, canonicalPath: string) => {
    return getProjectSettings(canonicalPath)
  })

  ipcMain.handle(IPC_CHANNELS.SAVE_PROJECT_SETTINGS, async (_event, settings: StoredProject) => {
    return saveProjectSettings(settings)
  })

  ipcMain.handle(IPC_CHANNELS.GET_GIT_STATUS, async (_event, path: string) => {
    return getGitStatus(path)
  })

  ipcMain.handle(IPC_CHANNELS.OPEN_IN_FINDER, async (_event, path: string) => {
    return shell.openPath(path)
  })

  ipcMain.handle(IPC_CHANNELS.OPEN_FILE, async (_event, path: string) => {
    return shell.openPath(path)
  })

  ipcMain.handle(IPC_CHANNELS.GET_APP_VERSION, async () => {
    return APP_VERSION
  })

  // -------------------------------------------------------------------------
  // Vercel handlers
  // -------------------------------------------------------------------------

  ipcMain.handle(IPC_CHANNELS.VERCEL_HAS_TOKEN, async () => {
    return hasVercelToken()
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_SAVE_TOKEN, async (_event, token: string) => {
    const parsed = vercelTokenSchema.safeParse(token)
    if (!parsed.success) {
      throw new Error('Invalid Vercel API token.')
    }
    await saveVercelToken(parsed.data)
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_DELETE_TOKEN, async () => {
    await deleteVercelToken()
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_LIST_TEAMS, async () => {
    const token = await getVercelToken()
    if (!token) throw new Error('No Vercel API token stored.')
    return vercelApi.listTeams(token)
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_LIST_PROJECTS, async (_event, teamId: string) => {
    const parsed = vercelListProjectsSchema.safeParse({ teamId })
    if (!parsed.success) {
      throw new Error(`Invalid team ID: ${parsed.error.message}`)
    }
    const token = await getVercelToken()
    if (!token) throw new Error('No Vercel API token stored.')
    return vercelApi.listProjects(token, parsed.data.teamId)
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_GET_PROJECT_DETAIL, async (_event, projectId: string, teamId: string) => {
    const parsed = vercelProjectDetailSchema.safeParse({ projectId, teamId })
    if (!parsed.success) {
      throw new Error(`Invalid project or team ID: ${parsed.error.message}`)
    }
    const token = await getVercelToken()
    if (!token) throw new Error('No Vercel API token stored.')
    return vercelApi.getProjectDetail(token, parsed.data.projectId, parsed.data.teamId)
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_LIST_ENV_VARS, async (_event, projectId: string, teamId: string) => {
    const parsed = vercelListEnvVarsSchema.safeParse({ projectId, teamId })
    if (!parsed.success) {
      throw new Error(`Invalid project or team ID: ${parsed.error.message}`)
    }
    const token = await getVercelToken()
    if (!token) throw new Error('No Vercel API token stored.')
    return vercelApi.listEnvVars(token, parsed.data.projectId, parsed.data.teamId)
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_CREATE_ENV_VAR, async (_event, projectId: string, teamId: string, input: VercelEnvVarInput) => {
    const parsed = vercelCreateEnvVarSchema.safeParse({ projectId, teamId, input })
    if (!parsed.success) {
      throw new Error(`Invalid env var input: ${parsed.error.message}`)
    }
    const token = await getVercelToken()
    if (!token) throw new Error('No Vercel API token stored.')
    return vercelApi.createEnvVar(token, parsed.data.projectId, parsed.data.teamId, parsed.data.input)
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_UPDATE_ENV_VAR, async (_event, projectId: string, teamId: string, envId: string, input: VercelEnvVarInput) => {
    const parsed = vercelUpdateEnvVarSchema.safeParse({ projectId, teamId, envId, input })
    if (!parsed.success) {
      throw new Error(`Invalid env var input: ${parsed.error.message}`)
    }
    const token = await getVercelToken()
    if (!token) throw new Error('No Vercel API token stored.')
    return vercelApi.updateEnvVar(token, parsed.data.projectId, parsed.data.teamId, parsed.data.envId, parsed.data.input)
  })

  ipcMain.handle(IPC_CHANNELS.VERCEL_DELETE_ENV_VAR, async (_event, projectId: string, teamId: string, envId: string) => {
    const parsed = vercelDeleteEnvVarSchema.safeParse({ projectId, teamId, envId })
    if (!parsed.success) {
      throw new Error(`Invalid project, team, or env var ID: ${parsed.error.message}`)
    }
    const token = await getVercelToken()
    if (!token) throw new Error('No Vercel API token stored.')
    await vercelApi.deleteEnvVar(token, parsed.data.projectId, parsed.data.teamId, parsed.data.envId)
  })

  // E2E only: set project path for testing
  ipcMain.handle(IPC_CHANNELS.E2E_SELECT_PROJECT, async (_event, path: string) => {
    if (process.env.ENVICON_E2E !== '1') {
      throw new Error('E2E project selection is only available when ENVICON_E2E=1')
    }
    e2eProjectPath = path
    return true
  })

  // -----------------------------------------------------------------------
  // Menu-bar / panel control
  // -----------------------------------------------------------------------

  // Close panel (Escape key from renderer)
  ipcMain.on(IPC_CHANNELS.CLOSE_PANEL, () => {
    hidePanel()
  })

  // Quit the application completely
  ipcMain.on(IPC_CHANNELS.QUIT_APP, () => {
    app.quit()
  })

  // Launch-at-login preference
  ipcMain.handle(IPC_CHANNELS.GET_LAUNCH_AT_LOGIN, async () => {
    return app.getLoginItemSettings().openAtLogin
  })

  ipcMain.handle(IPC_CHANNELS.SET_LAUNCH_AT_LOGIN, async (_event, enabled: boolean) => {
    app.setLoginItemSettings({ openAtLogin: enabled })
    return true
  })
}

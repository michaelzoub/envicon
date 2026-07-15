import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../main/ipc/channels'
import type { EnviconAPI } from '@shared/types'

const api: EnviconAPI = {
  selectProject: () => ipcRenderer.invoke(IPC_CHANNELS.SELECT_PROJECT),
  selectImage: () => ipcRenderer.invoke(IPC_CHANNELS.SELECT_IMAGE),
  analyzeProject: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.ANALYZE_PROJECT, path),
  inspectProject: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.INSPECT_PROJECT, path),
  generatePreview: (params) => ipcRenderer.invoke(IPC_CHANNELS.GENERATE_PREVIEW, params),
  readImage: (path: string, size: number) => ipcRenderer.invoke(IPC_CHANNELS.READ_IMAGE, path, size),
  planChanges: (input) => ipcRenderer.invoke(IPC_CHANNELS.PLAN_CHANGES, input),
  applyChanges: (input) => ipcRenderer.invoke(IPC_CHANNELS.APPLY_CHANGES, input),
  verifyProject: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.VERIFY_PROJECT, path),
  revertChanges: (projectPath: string) => ipcRenderer.invoke(IPC_CHANNELS.REVERT_CHANGES, projectPath),
  getRecentProjects: () => ipcRenderer.invoke(IPC_CHANNELS.GET_RECENT_PROJECTS),
  getProjectSettings: (canonicalPath: string) => ipcRenderer.invoke(IPC_CHANNELS.GET_PROJECT_SETTINGS, canonicalPath),
  saveProjectSettings: (settings) => ipcRenderer.invoke(IPC_CHANNELS.SAVE_PROJECT_SETTINGS, settings),
  getGitStatus: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.GET_GIT_STATUS, path),
  openInFinder: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_IN_FINDER, path),
  openFile: (path: string) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_FILE, path),
  getAppVersion: () => ipcRenderer.invoke(IPC_CHANNELS.GET_APP_VERSION),
  // Vercel
  vercelHasToken: () => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_HAS_TOKEN),
  vercelSaveToken: (token) => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_SAVE_TOKEN, token),
  vercelDeleteToken: () => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_DELETE_TOKEN),
  vercelListTeams: () => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_LIST_TEAMS),
  vercelListProjects: (teamId) => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_LIST_PROJECTS, teamId),
  vercelGetProjectDetail: (projectId, teamId) => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_GET_PROJECT_DETAIL, projectId, teamId),
  vercelListEnvVars: (projectId, teamId) => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_LIST_ENV_VARS, projectId, teamId),
  vercelCreateEnvVar: (projectId, teamId, input) => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_CREATE_ENV_VAR, projectId, teamId, input),
  vercelUpdateEnvVar: (projectId, teamId, envId, input) => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_UPDATE_ENV_VAR, projectId, teamId, envId, input),
  vercelDeleteEnvVar: (projectId, teamId, envId) => ipcRenderer.invoke(IPC_CHANNELS.VERCEL_DELETE_ENV_VAR, projectId, teamId, envId),
  // Menu-bar / panel control
  closePanel: () => ipcRenderer.send(IPC_CHANNELS.CLOSE_PANEL),
  quitApp: () => ipcRenderer.send(IPC_CHANNELS.QUIT_APP),
  getLaunchAtLogin: () => ipcRenderer.invoke(IPC_CHANNELS.GET_LAUNCH_AT_LOGIN),
  setLaunchAtLogin: (enabled: boolean) => ipcRenderer.invoke(IPC_CHANNELS.SET_LAUNCH_AT_LOGIN, enabled)
}

// E2E-only extension
if (process.env.ENVICON_E2E === '1') {
  ;(api as any).e2eSelectProject = (path: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.E2E_SELECT_PROJECT, path)
}

contextBridge.exposeInMainWorld('envicon', api)

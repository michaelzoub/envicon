export const IPC_CHANNELS = {
  SELECT_PROJECT: 'envicon:select-project',
  SELECT_IMAGE: 'envicon:select-image',
  ANALYZE_PROJECT: 'envicon:analyze-project',
  INSPECT_PROJECT: 'envicon:inspect-project',
  GENERATE_PREVIEW: 'envicon:generate-preview',
  READ_IMAGE: 'envicon:read-image',
  PLAN_CHANGES: 'envicon:plan-changes',
  APPLY_CHANGES: 'envicon:apply-changes',
  VERIFY_PROJECT: 'envicon:verify-project',
  REVERT_CHANGES: 'envicon:revert-changes',
  GET_RECENT_PROJECTS: 'envicon:get-recent-projects',
  GET_PROJECT_SETTINGS: 'envicon:get-project-settings',
  SAVE_PROJECT_SETTINGS: 'envicon:save-project-settings',
  GET_GIT_STATUS: 'envicon:get-git-status',
  OPEN_IN_FINDER: 'envicon:open-in-finder',
  OPEN_FILE: 'envicon:open-file',
  GET_APP_VERSION: 'envicon:get-app-version',
  // Vercel
  VERCEL_HAS_TOKEN: 'envicon:vercel:has-token',
  VERCEL_SAVE_TOKEN: 'envicon:vercel:save-token',
  VERCEL_DELETE_TOKEN: 'envicon:vercel:delete-token',
  VERCEL_LIST_TEAMS: 'envicon:vercel:list-teams',
  VERCEL_LIST_PROJECTS: 'envicon:vercel:list-projects',
  VERCEL_GET_PROJECT_DETAIL: 'envicon:vercel:get-project-detail',
  VERCEL_LIST_ENV_VARS: 'envicon:vercel:list-env-vars',
  VERCEL_CREATE_ENV_VAR: 'envicon:vercel:create-env-var',
  VERCEL_UPDATE_ENV_VAR: 'envicon:vercel:update-env-var',
  VERCEL_DELETE_ENV_VAR: 'envicon:vercel:delete-env-var',
  // Menu-bar / panel control
  CLOSE_PANEL: 'envicon:close-panel',
  QUIT_APP: 'envicon:quit-app',
  GET_LAUNCH_AT_LOGIN: 'envicon:get-launch-at-login',
  SET_LAUNCH_AT_LOGIN: 'envicon:set-launch-at-login',
  // E2E only
  E2E_SELECT_PROJECT: 'envicon:e2e:select-project'
} as const

export type IpcChannel = typeof IPC_CHANNELS[keyof typeof IPC_CHANNELS]

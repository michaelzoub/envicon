import {
  app,
  BrowserWindow,
  Tray,
  Menu,
  screen,
  nativeImage
} from 'electron'
import { join } from 'path'
import { createTrayIcon } from './icons'
import { calculatePanelPosition } from './positioning'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const PANEL_WIDTH = 480
export const PANEL_HEIGHT = 640
const PANEL_MARGIN = 4

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let tray: Tray | null = null
let panel: BrowserWindow | null = null
let isPanelVisible = false
let dialogActive = false
let panelLoaded = false
let isQuitting = false

// ---------------------------------------------------------------------------
// Dialog-active coordination
// ---------------------------------------------------------------------------

/**
 * Sets a flag that prevents the panel from hiding on blur while a native
 * file or folder dialog is open.
 */
export function setDialogActive(active: boolean): void {
  dialogActive = active
}

// ---------------------------------------------------------------------------
// Panel visibility
// ---------------------------------------------------------------------------

export function showPanel(): void {
  if (!panel || !tray) return

  // Reposition every time we show, in case displays changed
  repositionPanel()

  if (!isPanelVisible) {
    panel.show()
    panel.focus()
    isPanelVisible = true
  } else {
    // Already visible — just focus
    panel.focus()
  }
}

export function hidePanel(): void {
  if (!panel || !isPanelVisible) return
  panel.hide()
  isPanelVisible = false
}

export function togglePanel(): void {
  if (isPanelVisible) {
    hidePanel()
  } else {
    showPanel()
  }
}

export function isPanelShown(): boolean {
  return isPanelVisible
}

export function getPanel(): BrowserWindow | null {
  return panel
}

function repositionPanel(): void {
  if (!panel || !tray) return

  const trayBounds = tray.getBounds()
  const display = screen.getDisplayNearestPoint({
    x: trayBounds.x + trayBounds.width / 2,
    y: trayBounds.y + trayBounds.height / 2
  })
  const { x, y } = calculatePanelPosition(
    trayBounds,
    display.workArea,
    PANEL_WIDTH,
    PANEL_HEIGHT
  )
  panel.setPosition(x, y, false)
}

// ---------------------------------------------------------------------------
// Tray + panel creation
// ---------------------------------------------------------------------------

/**
 * Creates the tray status item and the hidden panel BrowserWindow.
 *
 * @param loadPanel  callback that loads the renderer into the panel window
 */
export async function createTrayPanel(
  loadPanel: (window: BrowserWindow) => void
): Promise<{ tray: Tray; panel: BrowserWindow }> {
  // --- Tray icon ---
  let icon: Electron.NativeImage
  try {
    icon = await createTrayIcon()
  } catch (err) {
    // Fallback to a 1x1 transparent image if icon generation fails.
    // The tray will still be created and clickable.
    console.error('[envicon] Failed to generate tray icon:', err)
    icon = nativeImage.createEmpty()
  }

  tray = new Tray(icon)
  tray.setToolTip('Envicon')

  // --- Panel window ---
  panel = new BrowserWindow({
    width: PANEL_WIDTH,
    height: PANEL_HEIGHT,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: true,
    transparent: false,
    backgroundColor: '#ffffff',
    hiddenInMissionControl: true,
    roundedCorners: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  // Load the renderer content
  loadPanel(panel)
  panel.once('ready-to-show', () => {
    panelLoaded = true
  })

  // --- Tray click toggles panel ---
  tray.on('click', () => {
    togglePanel()
  })

  // --- Context menu (right-click) ---
  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open Envicon',
      click: () => showPanel()
    },
    { type: 'separator' },
    {
      label: 'Quit Envicon',
      accelerator: 'Cmd+Q',
      click: () => app.quit()
    }
  ])
  tray.setContextMenu(contextMenu)

  // --- Panel blur → hide (click outside) ---
  // Guarded by dialogActive so native file dialogs don't dismiss the panel.
  panel.on('blur', () => {
    if (!dialogActive && isPanelVisible) {
      hidePanel()
    }
  })

  // --- Prevent actual close — hide instead so state is preserved ---
  panel.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      hidePanel()
    }
  })

  // --- Reposition on display changes ---
  screen.on('display-metrics-changed', () => {
    if (isPanelVisible) repositionPanel()
  })
  screen.on('display-added', () => {
    if (isPanelVisible) repositionPanel()
  })
  screen.on('display-removed', () => {
    // If the display containing the panel was removed, hide the panel.
    // It will be repositioned when shown again.
    if (isPanelVisible) hidePanel()
  })

  // --- Minimal application menu for keyboard shortcuts (Cmd+Q) ---
  // On macOS, this provides the standard Quit shortcut when the panel is key.
  const appMenu = Menu.buildFromTemplate([
    {
      label: 'Envicon',
      submenu: [
        { role: 'quit', label: 'Quit Envicon', accelerator: 'Cmd+Q' }
      ]
    }
  ])
  Menu.setApplicationMenu(appMenu)

  return { tray, panel }
}

/**
 * Cleanup — destroys tray and panel.
 * Called during app shutdown.
 */
export function destroyTrayPanel(): void {
  isQuitting = true
  if (panel) {
    panel.destroy()
    panel = null
  }
  if (tray) {
    tray.destroy()
    tray = null
  }
  isPanelVisible = false
  panelLoaded = false
}

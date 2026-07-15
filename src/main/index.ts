import { app, shell } from 'electron'
import { join } from 'path'
import { registerIpcHandlers } from './ipc/handlers'
import { createTrayPanel, showPanel, destroyTrayPanel } from './tray'

// ---------------------------------------------------------------------------
// Single-instance lock — prevent duplicate menu-bar icons and panel instances
// ---------------------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  // Another instance is already running — quit this one.
  app.quit()
} else {
  app.on('second-instance', () => {
    // If a second instance is launched, focus the existing panel.
    showPanel()
  })

  // -----------------------------------------------------------------------
  // Activation policy (macOS only)
  //
  // Production  → 'accessory'  (no Dock icon, menu-bar utility)
  // Development → 'regular'    (Dock icon visible for convenience)
  //
  // The production Info.plist also sets LSUIElement = true so the app
  // starts as a background agent without briefly flashing in the Dock.
  // On Windows/Linux the activation policy API is not available; the
  // tray still works normally without it.
  // -----------------------------------------------------------------------

  if (process.platform === 'darwin') {
    if (app.isPackaged) {
      app.setActivationPolicy('accessory')
    } else {
      app.setActivationPolicy('regular')
    }
  }

  // -----------------------------------------------------------------------
  // App ready
  // -----------------------------------------------------------------------

  app.whenReady().then(async () => {
    registerIpcHandlers()

    await createTrayPanel((panel) => {
      // Open external links in the default browser, not inside the panel
      panel.webContents.setWindowOpenHandler((details) => {
        shell.openExternal(details.url)
        return { action: 'deny' }
      })

      // Load the renderer
      if (process.env['ELECTRON_RENDERER_URL']) {
        panel.loadURL(process.env['ELECTRON_RENDERER_URL'])
      } else {
        panel.loadFile(join(__dirname, '../renderer/index.html'))
      }
    })

    // In E2E test mode, auto-show the panel so Playwright can interact
    if (process.env.ENVICON_E2E === '1') {
      showPanel()
    }

    app.on('activate', () => {
      // On macOS, re-activate shows the panel (e.g., clicking Dock in dev)
      showPanel()
    })
  })

  // -----------------------------------------------------------------------
  // Lifecycle — keep running in the background as a menu-bar utility
  // -----------------------------------------------------------------------

  app.on('window-all-closed', () => {
    // Do NOT quit when the panel is hidden.
    // The app stays resident until the user explicitly quits via the
    // tray context menu, the in-panel Quit button, or Cmd+Q.
  })

  app.on('before-quit', () => {
    // destroyTrayPanel sets the isQuitting flag so the panel's close
    // handler doesn't intercept the quit and hide instead.
    destroyTrayPanel()
  })
}

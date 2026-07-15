/**
 * Pure panel-positioning logic, extracted from tray.ts so it can be
 * unit-tested without importing Electron.
 */

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Calculates where the panel should appear relative to the tray icon,
 * constrained to the visible work area of the display that contains the icon.
 *
 * Handles:
 * - multi-monitor arrangements (caller passes the correct work area)
 * - tray at the top of the screen (macOS menu bar) → panel below
 * - tray at the bottom of the screen (Windows/Linux taskbar) → panel above
 * - horizontal clamping so the panel never overflows the screen edges
 */
export function calculatePanelPosition(
  trayBounds: Rect,
  workArea: Rect,
  panelWidth: number,
  panelHeight: number,
  margin: number = 4
): { x: number; y: number } {
  // Center horizontally on the tray icon
  const centerX = trayBounds.x + trayBounds.width / 2
  let x = Math.round(centerX - panelWidth / 2)

  // Clamp horizontally within the work area
  x = Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - panelWidth))

  // Try positioning below the tray icon (macOS menu bar)
  const yBelow = Math.round(trayBounds.y + trayBounds.height + margin)

  if (yBelow + panelHeight <= workArea.y + workArea.height) {
    return { x, y: yBelow }
  }

  // Not enough space below — position above the tray icon (Windows/Linux)
  const yAbove = Math.round(trayBounds.y - panelHeight - margin)
  return { x, y: Math.max(workArea.y, yAbove) }
}

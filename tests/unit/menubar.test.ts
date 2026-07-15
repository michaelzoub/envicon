import { describe, it, expect } from 'vitest'
import { calculatePanelPosition, type Rect } from '../../src/main/positioning'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRect(x: number, y: number, width: number, height: number): Rect {
  return { x, y, width, height }
}

// Standard 1440x900 macOS display work area (menu bar = 25px)
const MAC_DISPLAY = makeRect(0, 25, 1440, 875)

// Tray icon centered on a 1440px display, in the menu bar
function macTrayBounds(centerX: number = 720): Rect {
  return makeRect(centerX - 11, 0, 22, 25)
}

// Windows-style bottom taskbar
const WIN_DISPLAY = makeRect(0, 0, 1920, 1040) // taskbar is 40px
function winTrayBounds(): Rect {
  return makeRect(1900, 1040, 20, 40)
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('calculatePanelPosition', () => {
  const PANEL_W = 480
  const PANEL_H = 640

  it('positions panel below the tray icon on macOS (top menu bar)', () => {
    const tray = macTrayBounds(720)
    const pos = calculatePanelPosition(tray, MAC_DISPLAY, PANEL_W, PANEL_H)
    expect(pos.y).toBe(tray.y + tray.height + 4) // 25 + 4 = 29
    expect(pos.x).toBe(Math.round(720 - PANEL_W / 2)) // centered
  })

  it('positions panel above the tray icon on Windows (bottom taskbar)', () => {
    const tray = winTrayBounds()
    const pos = calculatePanelPosition(tray, WIN_DISPLAY, PANEL_W, PANEL_H)
    // Not enough space below (taskbar at bottom) → above
    expect(pos.y).toBe(Math.round(tray.y - PANEL_H - 4))
  })

  it('clamps horizontally so the panel never overflows the left edge', () => {
    const tray = macTrayBounds(10) // tray near the left edge
    const pos = calculatePanelPosition(tray, MAC_DISPLAY, PANEL_W, PANEL_H)
    expect(pos.x).toBe(MAC_DISPLAY.x) // 0
  })

  it('clamps horizontally so the panel never overflows the right edge', () => {
    const tray = macTrayBounds(1430) // tray near the right edge
    const pos = calculatePanelPosition(tray, MAC_DISPLAY, PANEL_W, PANEL_H)
    expect(pos.x).toBe(MAC_DISPLAY.x + MAC_DISPLAY.width - PANEL_W) // 1440 - 480 = 960
  })

  it('handles secondary display to the right of the primary', () => {
    // Secondary display: 1920,0 to 3360,900
    const secondaryDisplay = makeRect(1920, 25, 1440, 875)
    const tray = makeRect(2400, 0, 22, 25) // tray on secondary display
    const pos = calculatePanelPosition(tray, secondaryDisplay, PANEL_W, PANEL_H)
    expect(pos.x).toBeGreaterThanOrEqual(secondaryDisplay.x)
    expect(pos.x + PANEL_W).toBeLessThanOrEqual(secondaryDisplay.x + secondaryDisplay.width)
    expect(pos.y).toBe(tray.y + tray.height + 4)
  })

  it('handles secondary display to the left of the primary', () => {
    // Secondary display: -1440,0 to 0,900
    const secondaryDisplay = makeRect(-1440, 25, 1440, 875)
    const tray = makeRect(-720, 0, 22, 25)
    const pos = calculatePanelPosition(tray, secondaryDisplay, PANEL_W, PANEL_H)
    expect(pos.x).toBeGreaterThanOrEqual(secondaryDisplay.x)
    expect(pos.x + PANEL_W).toBeLessThanOrEqual(secondaryDisplay.x + secondaryDisplay.width)
  })

  it('handles vertical secondary display', () => {
    // Vertical display below the primary: 0,900 to 1440,2200
    const verticalDisplay = makeRect(0, 900, 1440, 1300)
    const tray = makeRect(720, 900, 22, 25)
    const pos = calculatePanelPosition(tray, verticalDisplay, PANEL_W, PANEL_H)
    expect(pos.y).toBe(tray.y + tray.height + 4)
    // Centered on tray icon: (720 + 11) - 240 = 491
    expect(pos.x).toBe(Math.round(tray.x + tray.width / 2 - PANEL_W / 2))
  })

  it('respects the margin parameter', () => {
    const tray = macTrayBounds(720)
    const pos = calculatePanelPosition(tray, MAC_DISPLAY, PANEL_W, PANEL_H, 10)
    expect(pos.y).toBe(tray.y + tray.height + 10)
  })

  it('handles very small work area gracefully', () => {
    const smallDisplay = makeRect(0, 25, 500, 300)
    const tray = makeRect(240, 0, 22, 25)
    const pos = calculatePanelPosition(tray, smallDisplay, PANEL_W, PANEL_H)
    // Panel is taller than the work area — should still clamp to work area top
    expect(pos.y).toBeGreaterThanOrEqual(smallDisplay.y)
  })

  it('panel stays within visible screen bounds on all test scenarios', () => {
    const scenarios = [
      { tray: macTrayBounds(720), area: MAC_DISPLAY },
      { tray: macTrayBounds(10), area: MAC_DISPLAY },
      { tray: macTrayBounds(1430), area: MAC_DISPLAY },
      { tray: winTrayBounds(), area: WIN_DISPLAY },
      { tray: makeRect(2400, 0, 22, 25), area: makeRect(1920, 25, 1440, 875) },
    ]
    for (const { tray, area } of scenarios) {
      const pos = calculatePanelPosition(tray, area, PANEL_W, PANEL_H)
      expect(pos.x).toBeGreaterThanOrEqual(area.x)
      expect(pos.x + PANEL_W).toBeLessThanOrEqual(area.x + area.width)
    }
  })

  it('falls back to above when panel does not fit below but fits above', () => {
    // Work area is 1000px tall, tray near the bottom
    const display = makeRect(0, 25, 1440, 1000)
    const tray = makeRect(720, 800, 22, 25) // tray near bottom of work area
    const pos = calculatePanelPosition(tray, display, PANEL_W, PANEL_H)
    // Below: 800 + 25 + 4 = 829, 829 + 640 = 1469 > 1025 → doesn't fit
    // Above: 800 - 640 - 4 = 156, which is >= 25 (workArea.y)
    expect(pos.y).toBe(Math.round(tray.y - PANEL_H - 4))
  })
})

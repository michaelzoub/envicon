import React from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'

export interface OverflowMenuProps {
  launchAtLogin: boolean
  onToggleLaunchAtLogin: () => void
  onQuit: () => void
}

export function OverflowMenu({
  launchAtLogin,
  onToggleLaunchAtLogin,
  onQuit
}: OverflowMenuProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="More options"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-fg-secondary transition-[background-color,color] duration-140 hover:bg-bg-hover hover:text-fg-primary"
        >
          <svg className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <circle cx="3.5" cy="8" r="1.2" />
            <circle cx="8" cy="8" r="1.2" />
            <circle cx="12.5" cy="8" r="1.2" />
          </svg>
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[200px] rounded-card bg-white p-1 shadow-pop animate-scale-in origin-[var(--radix-dropdown-menu-content-transform-origin)]"
        >
          <DropdownMenu.CheckboxItem
            checked={launchAtLogin}
            onCheckedChange={onToggleLaunchAtLogin}
            className="flex cursor-pointer items-center gap-2 rounded-control px-2.5 py-2 text-[13px] text-fg-primary outline-none transition-[background-color] duration-140 data-[highlighted]:bg-bg-hover"
          >
            <span className="flex h-4 w-4 items-center justify-center">
              {launchAtLogin && (
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              )}
            </span>
            Launch at Login
          </DropdownMenu.CheckboxItem>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item
            onSelect={onQuit}
            className="flex cursor-pointer items-center gap-2 rounded-control px-2.5 py-2 text-[13px] text-red-600 outline-none transition-[background-color] duration-140 data-[highlighted]:bg-red-50"
          >
            Quit Envicon
            <span className="ml-auto text-[11px] text-fg-tertiary">⌘Q</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

import type { EnviconAPI } from '@shared/types'

declare global {
  interface Window {
    envicon: EnviconAPI & {
      e2eSelectProject?: (path: string) => Promise<boolean>
    }
  }
}

import type { FrameworkAdapter } from '@shared/types'
import { nextAppRouterAdapter } from './next-app-router'
import { nextPagesRouterAdapter } from './next-pages-router'
import { viteReactAdapter } from './vite-react'
import { astroAdapter } from './astro'
import { plainHtmlAdapter } from './plain-html'
import { unsupportedAdapter } from './unsupported'

const adapters: Record<string, FrameworkAdapter> = {
  'next-app-router': nextAppRouterAdapter,
  'next-pages-router': nextPagesRouterAdapter,
  'vite-react': viteReactAdapter,
  'astro': astroAdapter,
  'plain-html': plainHtmlAdapter,
  'unsupported': unsupportedAdapter
}

export function getAdapter(id: string): FrameworkAdapter | null {
  return adapters[id] || null
}

export function getAllAdapters(): FrameworkAdapter[] {
  return Object.values(adapters)
}

export function getSupportedAdapterIds(): string[] {
  return ['next-app-router', 'next-pages-router', 'vite-react', 'astro', 'plain-html']
}

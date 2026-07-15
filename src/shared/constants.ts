export const APP_VERSION = '1.0.0'
export const ASSET_SIZE = 128
export const ASSET_PADDING_RATIO = 0.12
export const PREVIEW_SIZES = [16, 32, 64]

export const DEV_ASSET_NAME = 'env-favicon-development.png'
export const PREVIEW_ASSET_NAME = 'env-favicon-preview.png'

export const DEFAULT_DEV_COLOR = '#F97316'
export const DEFAULT_PREVIEW_COLOR = '#7C3AED'

export const ENVICON_MARKERS = {
  start: 'envicon:start',
  end: 'envicon:end'
}

export const COLOR_PRESETS = {
  development: [
    '#F97316', // orange
    '#EF4444', // red
    '#F59E0B', // amber
    '#EAB308', // yellow
    '#84CC16', // lime
  ],
  preview: [
    '#7C3AED', // violet
    '#3B82F6', // blue
    '#6366F1', // indigo
    '#8B5CF6', // purple
    '#0EA5E9', // sky
  ]
}

export const FAVICON_CANDIDATE_PATHS = [
  'app/favicon.ico',
  'src/app/favicon.ico',
  'app/icon.png',
  'src/app/icon.png',
  'app/icon.svg',
  'src/app/icon.svg',
  'public/favicon.ico',
  'public/favicon.png',
  'public/favicon.svg',
  'public/icon.png',
  'static/favicon.ico',
  'static/favicon.png',
  'static/favicon.svg',
  'src/assets/favicon.ico',
  'src/assets/favicon.png',
  'src/assets/favicon.svg',
  'images/favicon.png',
  'images/favicon.ico',
]

export const FRAMEWORK_CONFIG_FILES = [
  'next.config.js',
  'next.config.mjs',
  'next.config.ts',
  'vite.config.ts',
  'vite.config.js',
  'vite.config.mjs',
  'astro.config.mjs',
  'astro.config.js',
  'astro.config.ts',
]

export const DEFAULT_CUSTOMIZATION = {
  backgroundStyle: 'rounded-square' as const,
  borderWidth: 0,
  iconScale: 0.76,
  showLabel: false,
  labelChar: undefined
}

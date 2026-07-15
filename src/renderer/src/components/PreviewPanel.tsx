import React from 'react'
import type { ChangePlan, CustomizationOptions, NormalizedEnv } from '@shared/types'
import { getEnvLabelChar } from '@shared/env'
import { Surface } from './Surface'
import { SegmentedControl } from './SegmentedControl'
import { BrowserTabPreview } from './BrowserTabPreview'
import { GeneratedFavicon } from './GeneratedFavicon'
import { FaviconThumbnail } from './FaviconThumbnail'

type PreviewEnv = NormalizedEnv

export interface PreviewPanelProps {
  faviconSourcePath: string | null
  devColor: string
  previewColor: string
  customization: CustomizationOptions
  siteName: string
  plan: ChangePlan | null
}

export function PreviewPanel({
  faviconSourcePath,
  devColor,
  previewColor,
  customization,
  siteName,
  plan
}: PreviewPanelProps) {
  const [env, setEnv] = React.useState<PreviewEnv>('development')

  const color = env === 'development' ? devColor : previewColor
  const labelChar = env === 'production' ? '' : getEnvLabelChar(env)
  const envLabel = env === 'development' ? 'Development' : env === 'preview' ? 'Staging' : 'Production'

  const icon =
    env === 'production' ? (
      <FaviconThumbnail path={faviconSourcePath} size={16} alt="Production favicon" className="!rounded-none ![outline:none]" />
    ) : (
      <GeneratedFavicon
        faviconSourcePath={faviconSourcePath}
        color={color}
        customization={customization}
        labelChar={labelChar}
        size={16}
        alt={`${envLabel} favicon`}
      />
    )

  const fileCount = plan
    ? plan.filesToCreate.length + plan.filesToModify.length + plan.filesToMove.length
    : 0

  return (
    <Surface className="space-y-5" aria-label="Favicon preview">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-fg-primary">Preview</h3>
          <SegmentedControl
            size="sm"
            ariaLabel="Preview environment"
            value={env}
            onChange={setEnv}
            options={[
              { value: 'development', label: 'Dev' },
              { value: 'preview', label: 'Staging' },
              { value: 'production', label: 'Prod' }
            ]}
          />
        </div>
        <BrowserTabPreview icon={icon} siteName={siteName} label={envLabel} />
        {env === 'production' && (
          <p className="text-xs text-fg-tertiary">Production keeps the original favicon, unchanged.</p>
        )}
      </div>

      <div className="space-y-2">
        <span className="block text-[13px] font-medium text-fg-secondary">Inspection sizes</span>
        <div className="flex items-end gap-4">
          {([32, 64] as const).map((size) => (
            <div key={size} className="flex flex-col items-center gap-1.5">
              <div
                className="flex items-center justify-center rounded-control bg-bg-secondary"
                style={{ width: size + 16, height: size + 16 }}
              >
                {env === 'production' ? (
                  <FaviconThumbnail path={faviconSourcePath} size={size} alt={`Production favicon at ${size}px`} />
                ) : (
                  <GeneratedFavicon
                    faviconSourcePath={faviconSourcePath}
                    color={color}
                    customization={customization}
                    labelChar={labelChar}
                    size={size}
                    alt={`${envLabel} favicon at ${size}px`}
                  />
                )}
              </div>
              <span className="text-[11px] font-mono text-fg-tertiary">{size}×{size}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <span className="block text-[13px] font-medium text-fg-secondary">What gets generated</span>
        <p className="mt-1 text-xs leading-relaxed text-fg-tertiary">
          Envicon writes recolored favicon assets for development and staging into your
          project and wires them up so the right icon loads per environment.
          {plan && fileCount > 0 && (
            <>
              {' '}
              {plan.filesToCreate.length > 0 && `${plan.filesToCreate.length} new file${plan.filesToCreate.length === 1 ? '' : 's'}`}
              {plan.filesToCreate.length > 0 && plan.filesToModify.length > 0 && ', '}
              {plan.filesToModify.length > 0 && `${plan.filesToModify.length} modified`}
              .
            </>
          )}
        </p>
      </div>
    </Surface>
  )
}

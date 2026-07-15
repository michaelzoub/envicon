import React from 'react'
import type { CustomizationOptions, NormalizedEnv } from '@shared/types'
import { getEnvLabel, getEnvLabelChar, getDefaultColor } from '@shared/env'
import { SWATCH_PALETTE } from '../palette'
import { Surface } from './Surface'
import { Button } from './Button'
import { ColorInput } from './ColorInput'
import { ColorSwatch } from './ColorSwatch'
import { Switch } from './Switch'
import { GeneratedFavicon } from './GeneratedFavicon'

export interface EnvironmentConfiguratorProps {
  env: NormalizedEnv
  color: string
  onColorChange: (value: string) => void
  customization: CustomizationOptions
  onCustomizationChange: (next: CustomizationOptions) => void
  faviconSourcePath: string | null
  disabled?: boolean
}

export function EnvironmentConfigurator({
  env,
  color,
  onColorChange,
  customization,
  onCustomizationChange,
  faviconSourcePath,
  disabled = false
}: EnvironmentConfiguratorProps) {
  const label = getEnvLabel(env)
  const labelChar = getEnvLabelChar(env)
  const defaultColor = getDefaultColor(env)
  const isDefault = color.toUpperCase() === defaultColor.toUpperCase()

  return (
    <Surface className="space-y-5" aria-label={`${label} configuration`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <GeneratedFavicon
            faviconSourcePath={faviconSourcePath}
            color={color}
            customization={customization}
            labelChar={labelChar}
            size={32}
            alt={`${label} favicon`}
          />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-fg-primary">{label}</h3>
            <p className="text-xs text-fg-tertiary font-mono uppercase">{color}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onColorChange(defaultColor)}
          disabled={disabled || isDefault}
        >
          Reset
        </Button>
      </div>

      <fieldset disabled={disabled} className="space-y-4 border-0 m-0 p-0 min-w-0">
        <div className="space-y-2.5">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={`${label} color presets`}
          >
            {SWATCH_PALETTE.map((swatch) => (
              <ColorSwatch
                key={swatch.hex}
                color={swatch.hex}
                name={swatch.name}
                selected={color.toUpperCase() === swatch.hex}
                onSelect={onColorChange}
              />
            ))}
          </div>
          <ColorInput id={env} label={label} value={color} onChange={onColorChange} />
        </div>

        <div className="space-y-2">
          <span className="block text-[13px] font-medium text-fg-secondary">Background style</span>
          <div className="flex gap-1.5" role="group" aria-label={`${label} background style`}>
            {(['rounded-square', 'circle', 'border'] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => onCustomizationChange({ ...customization, backgroundStyle: style })}
                aria-pressed={customization.backgroundStyle === style}
                className={[
                  'btn h-8 px-3 text-xs',
                  customization.backgroundStyle === style ? 'btn-secondary !shadow-[0_0_0_1px_var(--fg-primary)]' : 'btn-ghost'
                ].join(' ')}
              >
                {style === 'rounded-square' ? 'Rounded square' : style === 'circle' ? 'Circle' : 'Border'}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor={`scale-${env}`} className="text-[13px] font-medium text-fg-secondary">
              Icon scale
            </label>
            <span className="text-xs text-fg-tertiary font-mono">
              {Math.round(customization.iconScale * 100)}%
            </span>
          </div>
          <input
            id={`scale-${env}`}
            type="range"
            min={0.4}
            max={1}
            step={0.02}
            value={customization.iconScale}
            onChange={(e) => onCustomizationChange({ ...customization, iconScale: parseFloat(e.target.value) })}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-bg-secondary"
          />
        </div>

        {customization.backgroundStyle === 'border' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor={`border-${env}`} className="text-[13px] font-medium text-fg-secondary">
                Border width
              </label>
              <span className="text-xs text-fg-tertiary font-mono">{customization.borderWidth}px</span>
            </div>
            <input
              id={`border-${env}`}
              type="range"
              min={0}
              max={8}
              step={1}
              value={customization.borderWidth}
              onChange={(e) => onCustomizationChange({ ...customization, borderWidth: parseInt(e.target.value, 10) })}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-bg-secondary"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <label htmlFor={`label-${env}`} className="block text-[13px] font-medium text-fg-secondary">
              Environment badge
            </label>
            <p className="text-xs text-fg-tertiary">Adds a small “{labelChar}” mark to the favicon.</p>
          </div>
          <Switch
            id={`label-${env}`}
            checked={customization.showLabel}
            onCheckedChange={(showLabel) => onCustomizationChange({ ...customization, showLabel })}
            disabled={disabled}
          />
        </div>
      </fieldset>
    </Surface>
  )
}

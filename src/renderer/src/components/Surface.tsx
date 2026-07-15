import React from 'react'

export interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'md' | 'lg'
  elevated?: boolean
}

export const Surface = React.forwardRef<HTMLDivElement, SurfaceProps>(
  ({ padding = 'md', elevated = false, className = '', children, ...props }, ref) => {
    const pad = padding === 'none' ? '' : padding === 'lg' ? 'p-6' : 'p-5'
    return (
      <div
        ref={ref}
        className={[
          'rounded-card bg-white',
          elevated ? 'shadow-card border border-transparent' : 'border border-border',
          pad,
          className
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {children}
      </div>
    )
  }
)
Surface.displayName = 'Surface'

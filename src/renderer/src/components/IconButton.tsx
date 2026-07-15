import React from 'react'

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  size?: 'sm' | 'md'
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, size = 'md', className = '', children, ...props }, ref) => {
    const sizing = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'
    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        title={label}
        className={['btn btn-ghost !p-0 shrink-0', sizing, className].join(' ')}
        {...props}
      >
        {children}
      </button>
    )
  }
)
IconButton.displayName = 'IconButton'

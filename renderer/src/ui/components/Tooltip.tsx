import React, { useState } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'

export interface TooltipProps {
  title: React.ReactNode
  children: React.ReactElement
}

export const Tooltip: React.FC<TooltipProps> = ({ title, children }) => {
  const { theme } = useTheme()
  const shadow = useShadow()
  const [open, setOpen] = useState(false)

  return (
    <span
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span
          style={{
            position: 'absolute',
            bottom: '100%',
            left: '50%',
            transform: 'translate(-50%, -8px)',
            background: theme.surface,
            color: theme.text,
            border: `1px solid ${theme.border}`,
            borderRadius: design.radius.base,
            boxShadow: shadow.sm,
            padding: `${design.spacing[1]} ${design.spacing[2]}`,
            whiteSpace: 'nowrap',
            fontSize: design.typography.fontSize.xs,
            zIndex: design.zIndex.tooltip,
          }}
          role="tooltip"
        >
          {title}
        </span>
      )}
    </span>
  )
}



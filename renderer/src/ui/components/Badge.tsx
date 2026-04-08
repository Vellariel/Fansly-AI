import React from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info'
  size?: 'sm' | 'md'
  children: React.ReactNode
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  children,
  style,
  ...props
}) => {
  const { theme } = useTheme()

  const variants = {
    default: {
      background: theme.surfaceElevated,
      color: theme.textSecondary,
    },
    success: {
      background: theme.successSubtle,
      color: theme.success,
    },
    warning: {
      background: theme.warningSubtle,
      color: theme.warning,
    },
    danger: {
      background: theme.dangerSubtle,
      color: theme.danger,
    },
    info: {
      background: theme.primarySubtle,
      color: theme.primary,
    },
  }

  const sizes = {
    sm: {
      padding: `${design.spacing[1]} ${design.spacing[2]}`,
      fontSize: design.typography.fontSize.xs,
      height: '20px',
    },
    md: {
      padding: `${design.spacing[1]} ${design.spacing[3]}`,
      fontSize: design.typography.fontSize.sm,
      height: '24px',
    },
  }

  const variantStyle = variants[variant]
  const sizeStyle = sizes[size]

  const badgeStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: design.typography.fontFamily,
    fontWeight: design.typography.fontWeight.medium,
    borderRadius: design.radius.full,
    userSelect: 'none',
    lineHeight: 1,
    ...variantStyle,
    ...sizeStyle,
    ...style,
  }

  return (
    <span style={badgeStyle} {...props}>
      {children}
    </span>
  )
}

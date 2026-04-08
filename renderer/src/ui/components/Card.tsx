import React from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'outlined'
  padding?: keyof typeof design.spacing
  children: React.ReactNode
}

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  padding = '6',
  children,
  style,
  ...props
}) => {
  const { theme } = useTheme()
  const shadow = useShadow()

  const variants = {
    default: {
      background: theme.surface,
      border: 'none',
      boxShadow: shadow.sm,
    },
    elevated: {
      background: theme.surface,
      border: 'none',
      boxShadow: shadow.lg,
    },
    outlined: {
      background: theme.surface,
      border: `1px solid ${theme.border}`,
      boxShadow: 'none',
    },
  }

  const variantStyle = variants[variant]

  const cardStyle: React.CSSProperties = {
    borderRadius: design.radius.xl,
    padding: design.spacing[padding],
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    ...variantStyle,
    ...style,
  }

  return (
    <div style={cardStyle} {...props}>
      {children}
    </div>
  )
}

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string
  subtitle?: string
  action?: React.ReactNode
  children?: React.ReactNode
}

export const CardHeader: React.FC<CardHeaderProps> = ({
  title,
  subtitle,
  action,
  children,
  style,
  ...props
}) => {
  const { theme } = useTheme()

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: design.spacing[4],
    ...style,
  }

  const titleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.lg,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    margin: 0,
    lineHeight: design.typography.lineHeight.tight,
  }

  const subtitleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    color: theme.textSecondary,
    margin: 0,
    marginTop: design.spacing[1],
    lineHeight: design.typography.lineHeight.normal,
  }

  return (
    <div style={headerStyle} {...props}>
      <div>
        {title && <h3 style={titleStyle}>{title}</h3>}
        {subtitle && <p style={subtitleStyle}>{subtitle}</p>}
        {children}
      </div>
      {action && (
        <div style={{ flexShrink: 0, marginLeft: design.spacing[4] }}>
          {action}
        </div>
      )}
    </div>
  )
}

export interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

export const CardContent: React.FC<CardContentProps> = ({
  children,
  style,
  ...props
}) => {
  const contentStyle: React.CSSProperties = {
    ...style,
  }

  return (
    <div style={contentStyle} {...props}>
      {children}
    </div>
  )
}

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

export const CardFooter: React.FC<CardFooterProps> = ({
  children,
  style,
  ...props
}) => {
  const { theme } = useTheme()
  
  const footerStyle: React.CSSProperties = {
    marginTop: design.spacing[4],
    paddingTop: design.spacing[4],
    borderTop: `1px solid ${theme.borderSubtle}`,
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[2],
    ...style,
  }

  return (
    <div style={footerStyle} {...props}>
      {children}
    </div>
  )
}

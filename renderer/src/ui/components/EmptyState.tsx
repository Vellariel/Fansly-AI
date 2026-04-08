/**
 * EmptyState Component
 * Clean empty state with icon and call-to-action
 * Reusable across all screens
 */

import React from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'
import { Button } from './Button'

export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
    icon?: React.ReactNode
  }
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  const { theme } = useTheme()

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: `${design.spacing[16]} ${design.spacing[8]}`,
    textAlign: 'center',
    minHeight: '400px',
  }

  const iconContainerStyle: React.CSSProperties = {
    width: 64,
    height: 64,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: design.radius.full,
    background: theme.surfaceElevated,
    color: theme.textMuted,
    fontSize: 32,
    marginBottom: design.spacing[4],
  }

  const titleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize['2xl'],
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    marginBottom: design.spacing[2],
  }

  const descriptionStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.base,
    color: theme.textSecondary,
    maxWidth: 400,
    lineHeight: design.typography.lineHeight.relaxed,
    marginBottom: action ? design.spacing[6] : 0,
  }

  return (
    <div style={containerStyle} role="status" aria-live="polite">
      {icon && <div style={iconContainerStyle} aria-hidden="true">{icon}</div>}
      <div style={titleStyle}>{title}</div>
      {description && <div style={descriptionStyle}>{description}</div>}
      {action && (
        <Button
          variant="primary"
          onClick={action.onClick}
          icon={action.icon}
          iconPosition="left"
        >
          {action.label}
        </Button>
      )}
    </div>
  )
}


/**
 * NextRunBadge Component
 * Displays next run time with visual indicator for due status
 */

import React from 'react'
import { design } from '../../../design/tokens'
import { useTheme } from '../../../theme/ThemeContext'
import { Badge } from '../../../components'
import type { NextRunInfo } from '../types'

interface NextRunBadgeProps {
  nextRun: NextRunInfo | null
  compact?: boolean
}

export const NextRunBadge: React.FC<NextRunBadgeProps> = ({ nextRun, compact = false }) => {
  const { theme } = useTheme()

  if (!nextRun) {
    return (
      <span style={{ color: theme.textMuted, fontSize: design.typography.fontSize.sm }}>
        —
      </span>
    )
  }

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[2],
  }

  const textStyle: React.CSSProperties = {
    color: nextRun.isDue ? theme.primary : theme.textSecondary,
    fontSize: compact ? design.typography.fontSize.sm : design.typography.fontSize.base,
    fontWeight: nextRun.isDue ? design.typography.fontWeight.semibold : design.typography.fontWeight.regular,
  }

  return (
    <div style={containerStyle}>
      <span style={textStyle}>{nextRun.label}</span>
      {nextRun.isDue && (
        <Badge variant="warning" size="sm">
          Due now
        </Badge>
      )}
    </div>
  )
}


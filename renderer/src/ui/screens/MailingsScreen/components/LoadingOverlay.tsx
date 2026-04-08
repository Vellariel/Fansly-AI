/**
 * LoadingOverlay Component
 * Clean loading state with spinner
 */

import React from 'react'
import { design } from '../../../design/tokens'
import { useTheme } from '../../../theme/ThemeContext'

interface LoadingOverlayProps {
  message?: string
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message = 'Loading...' }) => {
  const { theme } = useTheme()

  const overlayStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: design.spacing[8],
    minHeight: 300,
  }

  const spinnerStyle: React.CSSProperties = {
    width: 32,
    height: 32,
    border: `3px solid ${theme.borderSubtle}`,
    borderTopColor: theme.primary,
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
    marginBottom: design.spacing[4],
  }

  const messageStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.base,
    color: theme.textSecondary,
  }

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div style={overlayStyle} role="status" aria-live="polite">
        <div style={spinnerStyle} aria-hidden="true" />
        <div style={messageStyle}>{message}</div>
      </div>
    </>
  )
}


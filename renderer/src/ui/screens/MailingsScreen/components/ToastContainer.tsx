/**
 * ToastContainer Component
 * Beautiful toast notifications with animations
 */

import React from 'react'
import { design } from '../../../design/tokens'
import { useTheme, useShadow } from '../../../theme/ThemeContext'
import type { ToastNotification } from '../types'
import { CheckCircleIcon, AlertCircleIcon, InfoIcon } from '../../../icons'

interface ToastContainerProps {
  toasts: ToastNotification[]
  onDismiss: (id: string) => void
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  const { theme } = useTheme()
  const shadow = useShadow()

  if (toasts.length === 0) return null

  const containerStyle: React.CSSProperties = {
    position: 'fixed',
    bottom: design.spacing[6],
    right: design.spacing[6],
    display: 'flex',
    flexDirection: 'column',
    gap: design.spacing[3],
    zIndex: design.zIndex.toast,
    pointerEvents: 'none',
  }

  const getToastColor = (type: ToastNotification['type']) => {
    switch (type) {
      case 'success':
        return theme.success
      case 'error':
        return theme.danger
      case 'info':
        return theme.primary
    }
  }

  const getToastIcon = (type: ToastNotification['type']) => {
    switch (type) {
      case 'success':
        return <CheckCircleIcon />
      case 'error':
        return <AlertCircleIcon />
      case 'info':
        return <InfoIcon />
    }
  }

  return (
    <>
      <style>{`
        @keyframes slideInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes slideOutDown {
          from {
            opacity: 1;
            transform: translateY(0);
          }
          to {
            opacity: 0;
            transform: translateY(20px);
          }
        }
      `}</style>
      <div style={containerStyle}>
        {toasts.map((toast) => {
          const toastStyle: React.CSSProperties = {
            display: 'flex',
            alignItems: 'center',
            gap: design.spacing[3],
            padding: `${design.spacing[3]} ${design.spacing[4]}`,
            background: theme.surface,
            border: `1px solid ${getToastColor(toast.type)}`,
            borderRadius: design.radius.lg,
            boxShadow: shadow.lg,
            minWidth: 300,
            maxWidth: 500,
            animation: 'slideInUp 0.3s ease-out',
            pointerEvents: 'auto',
          }

          const iconStyle: React.CSSProperties = {
            color: getToastColor(toast.type),
            fontSize: 20,
            flexShrink: 0,
          }

          const messageStyle: React.CSSProperties = {
            flex: 1,
            fontSize: design.typography.fontSize.base,
            color: theme.text,
            lineHeight: design.typography.lineHeight.normal,
          }

          const closeButtonStyle: React.CSSProperties = {
            background: 'transparent',
            border: 'none',
            color: theme.textMuted,
            cursor: 'pointer',
            padding: design.spacing[1],
            fontSize: design.typography.fontSize.xl,
            lineHeight: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: design.radius.base,
            transition: `all ${design.animation.duration.fast} ${design.animation.easing.ease}`,
          }

          return (
            <div key={toast.id} style={toastStyle}>
              <div style={iconStyle}>
                {getToastIcon(toast.type)}
              </div>
              <div style={messageStyle}>{toast.message}</div>
              <button
                type="button"
                style={closeButtonStyle}
                onClick={() => onDismiss(toast.id)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = theme.surfaceHover
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent'
                }}
                aria-label="Close notification"
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}


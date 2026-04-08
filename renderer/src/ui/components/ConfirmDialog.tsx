/**
 * ConfirmDialog Component
 * Beautiful in-app confirmation dialog
 * Replaces native window.api.uiConfirm with modern UI
 */

import React, { useEffect, useState } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'
import { Button } from './Button'
import { AlertCircleIcon, InfoIcon } from '../icons'

export interface ConfirmDialogProps {
  isOpen: boolean
  title?: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning' | 'info'
  onConfirm: () => void
  onCancel: () => void
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'warning',
  onConfirm,
  onCancel,
}) => {
  const [isVisible, setIsVisible] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const { theme } = useTheme()
  const shadow = useShadow()

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true)
      requestAnimationFrame(() => {
        setIsAnimating(true)
      })
    } else {
      setIsAnimating(false)
      const timer = setTimeout(() => {
        setIsVisible(false)
      }, 200)
      return () => clearTimeout(timer)
    }
  }, [isOpen])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onCancel()
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      document.body.style.overflow = 'hidden'
    }

    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, onCancel])

  if (!isVisible) return null

  const variantConfig = {
    danger: {
      icon: <AlertCircleIcon />,
      iconColor: theme.danger,
      iconBg: theme.dangerSubtle,
      confirmVariant: 'danger' as const,
    },
    warning: {
      icon: <AlertCircleIcon />,
      iconColor: theme.warning,
      iconBg: theme.warningSubtle,
      confirmVariant: 'primary' as const,
    },
    info: {
      icon: <InfoIcon />,
      iconColor: theme.primary,
      iconBg: theme.primarySubtle,
      confirmVariant: 'primary' as const,
    },
  }

  const config = variantConfig[variant]

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    backgroundColor: theme.overlay,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: design.spacing[4],
    zIndex: design.zIndex.confirm,
    opacity: isAnimating ? 1 : 0,
    transition: `opacity ${design.animation.duration.slow} ${design.animation.easing.ease}`,
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
  }

  const dialogStyle: React.CSSProperties = {
    backgroundColor: theme.surface,
    borderRadius: design.radius['2xl'],
    boxShadow: shadow.xl,
    border: `1px solid ${theme.border}`,
    width: '100%',
    maxWidth: '440px',
    transform: isAnimating ? 'translateY(0) scale(1)' : 'translateY(30px) scale(0.96)',
    transition: `transform ${design.animation.duration.slow} ${design.animation.easing.spring}`,
    outline: 'none',
  }

  const contentStyle: React.CSSProperties = {
    padding: design.spacing[6],
  }

  const iconContainerStyle: React.CSSProperties = {
    width: 48,
    height: 48,
    borderRadius: design.radius.full,
    background: config.iconBg,
    color: config.iconColor,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 24,
    marginBottom: design.spacing[4],
    opacity: isAnimating ? 1 : 0,
    transform: isAnimating ? 'scale(1)' : 'scale(0.8)',
    transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring}`,
  }

  const titleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.xl,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    marginBottom: design.spacing[2],
    lineHeight: design.typography.lineHeight.tight,
    opacity: isAnimating ? 1 : 0,
    transform: isAnimating ? 'translateY(0)' : 'translateY(10px)',
    transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring} 100ms`,
  }

  const messageStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.base,
    color: theme.textSecondary,
    lineHeight: design.typography.lineHeight.relaxed,
    marginBottom: design.spacing[6],
    opacity: isAnimating ? 1 : 0,
    transform: isAnimating ? 'translateY(0)' : 'translateY(10px)',
    transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring} 150ms`,
  }

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    gap: design.spacing[3],
    justifyContent: 'flex-end',
    opacity: isAnimating ? 1 : 0,
    transform: isAnimating ? 'translateY(0)' : 'translateY(10px)',
    transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring} 200ms`,
  }

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onCancel()
    }
  }

  return (
    <div style={overlayStyle} onClick={handleOverlayClick} role="dialog" aria-modal="true">
      <div style={dialogStyle}>
        <div style={contentStyle}>
          <div style={iconContainerStyle} aria-hidden="true">
            {config.icon}
          </div>
          
          {title && <div style={titleStyle}>{title}</div>}
          
          <div style={messageStyle}>{message}</div>

          <div style={actionsStyle}>
            <Button
              variant="ghost"
              onClick={onCancel}
              size="md"
            >
              {cancelLabel}
            </Button>
            <Button
              variant={config.confirmVariant}
              onClick={onConfirm}
              size="md"
              autoFocus
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}


import React, { useEffect, useState } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  children: React.ReactNode
  closeOnOverlayClick?: boolean
  closeOnEscape?: boolean
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  size = 'md',
  children,
  closeOnOverlayClick = true,
  closeOnEscape = true,
}) => {
  const [isVisible, setIsVisible] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const { theme } = useTheme()
  const shadow = useShadow()

  const sizes = {
    sm: '380px',
    md: '460px',
    lg: '580px',
    xl: '800px',
  }

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true)
      // Delay animation start to ensure element is rendered
      requestAnimationFrame(() => {
        setIsAnimating(true)
      })
    } else {
      setIsAnimating(false)
      // Wait for animation to complete before hiding
      const timer = setTimeout(() => {
        setIsVisible(false)
      }, 200) // 200ms to match design.animation.duration.normal
      return () => clearTimeout(timer)
    }
  }, [isOpen])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (closeOnEscape && e.key === 'Escape') {
        onClose()
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      // Prevent background scroll
      document.body.style.overflow = 'hidden'
    }

    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, closeOnEscape, onClose])

  if (!isVisible) return null

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    backgroundColor: theme.overlay,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: design.spacing[4],
    zIndex: design.zIndex.modal,
    opacity: isAnimating ? 1 : 0,
    transition: `opacity ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    backdropFilter: 'blur(8px)',
  }

  const modalStyle: React.CSSProperties = {
    backgroundColor: theme.surface,
    borderRadius: design.radius['2xl'],
    boxShadow: shadow.xl,
    border: `1px solid ${theme.border}`,
    width: '100%',
    maxWidth: sizes[size],
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    transform: isAnimating ? 'translateY(0) scale(1)' : 'translateY(30px) scale(0.96)',
    transition: `transform ${design.animation.duration.slow} ${design.animation.easing.spring}`,
    outline: 'none',
  }

  const headerStyle: React.CSSProperties = {
    padding: `${design.spacing[6]} ${design.spacing[6]} ${design.spacing[4]}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottom: `1px solid ${theme.borderSubtle}`,
    flexShrink: 0,
  }

  const titleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.xl,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    margin: 0,
    lineHeight: design.typography.lineHeight.tight,
  }

  const closeButtonStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    width: '32px',
    height: '32px',
    borderRadius: design.radius.md,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    color: theme.textMuted,
    fontSize: '18px',
    lineHeight: 1,
    transition: `all ${design.animation.duration.fast} ${design.animation.easing.ease}`,
  }

  const contentStyle: React.CSSProperties = {
    flex: 1,
    overflow: 'auto',
    scrollBehavior: 'smooth',
  }

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (closeOnOverlayClick && e.target === e.currentTarget) {
      onClose()
    }
  }

  return (
    <div style={overlayStyle} onClick={handleOverlayClick}>
      <div style={modalStyle} role="dialog" aria-modal="true">
        {title && (
          <div style={headerStyle}>
            <h2 style={titleStyle}>{title}</h2>
            <button
              style={closeButtonStyle}
              onClick={onClose}
              aria-label="Close modal"
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = theme.surfaceHover
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
              }}
            >
              ×
            </button>
          </div>
        )}
        <div style={contentStyle}>
          {children}
        </div>
      </div>
    </div>
  )
}

export interface ModalHeaderProps {
  children: React.ReactNode
}

export const ModalHeader: React.FC<ModalHeaderProps> = ({ children }) => {
  const headerStyle: React.CSSProperties = {
    marginBottom: design.spacing[4],
  }

  return <div style={headerStyle}>{children}</div>
}

export interface ModalBodyProps {
  children: React.ReactNode
}

export const ModalBody: React.FC<ModalBodyProps> = ({ children }) => {
  const bodyStyle: React.CSSProperties = {
    padding: design.spacing[6],
    flex: 1,
    overflow: 'auto',
  }

  return <div style={bodyStyle}>{children}</div>
}

export interface ModalFooterProps {
  children: React.ReactNode
}

export const ModalFooter: React.FC<ModalFooterProps> = ({ children }) => {
  const { theme } = useTheme()
  
  const footerStyle: React.CSSProperties = {
    padding: `${design.spacing[4]} ${design.spacing[6]} ${design.spacing[6]}`,
    borderTop: `1px solid ${theme.borderSubtle}`,
    flexShrink: 0,
    backgroundColor: theme.surface,
    borderBottomLeftRadius: design.radius['2xl'],
    borderBottomRightRadius: design.radius['2xl'],
  }

  return <div style={footerStyle}>{children}</div>
}

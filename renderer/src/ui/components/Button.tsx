import React, { forwardRef, useState } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: React.ReactNode
  iconPosition?: 'left' | 'right'
  fullWidth?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ 
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  iconPosition = 'left',
  fullWidth = false,
  disabled,
  children,
  style,
  ...props
}, ref) => {
  const [isHovered, setIsHovered] = useState(false)
  const [isPressed, setIsPressed] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const { theme } = useTheme()
  const shadow = useShadow()

  const variants = {
    primary: {
      background: theme.primary,
      color: theme.textInverse,
      border: 'none',
      backgroundHover: theme.primaryHover,
      backgroundActive: theme.primaryActive,
      shadow: shadow.sm,
      shadowHover: shadow.md,
    },
    secondary: {
      background: theme.surface,
      color: theme.text,
      border: `1px solid ${theme.border}`,
      backgroundHover: theme.surfaceHover,
      backgroundActive: theme.surfaceActive,
      shadow: shadow.sm,
      shadowHover: shadow.md,
    },
    ghost: {
      background: 'transparent',
      color: theme.textSecondary,
      border: 'none',
      backgroundHover: theme.surfaceHover,
      backgroundActive: theme.surfaceActive,
      shadow: 'none',
      shadowHover: 'none',
    },
    danger: {
      background: theme.danger,
      color: theme.textInverse,
      border: 'none',
      backgroundHover: design.colors.danger[500],
      backgroundActive: design.colors.danger[600],
      shadow: shadow.sm,
      shadowHover: shadow.md,
    },
  }

  const sizes = {
    sm: {
      height: design.components.button.height.sm,
      padding: design.components.button.padding.sm,
      fontSize: design.typography.fontSize.sm,
      gap: design.spacing[2],
    },
    md: {
      height: design.components.button.height.md,
      padding: design.components.button.padding.md,
      fontSize: design.typography.fontSize.base,
      gap: design.spacing[2],
    },
    lg: {
      height: design.components.button.height.lg,
      padding: design.components.button.padding.lg,
      fontSize: design.typography.fontSize.lg,
      gap: design.spacing[3],
    },
  }

  const variantStyle = variants[variant]
  const sizeStyle = sizes[size]

  const getBackground = () => {
    if (disabled || loading) return variantStyle.background
    if (isPressed) return variantStyle.backgroundActive
    if (isHovered) return variantStyle.backgroundHover
    return variantStyle.background
  }

  const getShadow = () => {
    if (disabled || loading) return variantStyle.shadow
    if (isHovered && !isPressed) return variantStyle.shadowHover
    return variantStyle.shadow
  }

  const buttonStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: sizeStyle.gap,
    height: sizeStyle.height,
    padding: sizeStyle.padding,
    fontSize: sizeStyle.fontSize,
    fontWeight: design.typography.fontWeight.medium,
    fontFamily: design.typography.fontFamily,
    lineHeight: 1,
    borderRadius: design.radius.md,
    border: variantStyle.border,
    background: getBackground(),
    color: variantStyle.color,
    boxShadow: getShadow(),
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    opacity: disabled || loading ? 0.6 : 1,
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    transform: isPressed && !disabled ? 'translateY(1px)' : 'translateY(0)',
    width: fullWidth ? '100%' : 'auto',
    outline: isFocused ? `2px solid ${theme.primary}` : 'none',
    outlineOffset: 2,
    userSelect: 'none',
    ...style,
  }

  const iconSize = size === 'sm' ? 14 : size === 'md' ? 16 : 18

  const renderIcon = (icon: React.ReactNode) => (
    <span style={{ 
      display: 'flex', 
      alignItems: 'center', 
      fontSize: iconSize,
      lineHeight: 1,
    }}>
      {icon}
    </span>
  )

  const renderLoader = () => (
    <span style={{
      width: iconSize,
      height: iconSize,
      border: `2px solid ${variantStyle.color}`,
      borderTopColor: 'transparent',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite',
    }} />
  )

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <button
        ref={ref}
        style={buttonStyle}
        disabled={disabled || loading}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => { setIsHovered(false); setIsPressed(false) }}
        onMouseDown={() => setIsPressed(true)}
        onMouseUp={() => setIsPressed(false)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => { setIsFocused(false); setIsPressed(false) }}
        {...props}
      >
        {loading && renderLoader()}
        {!loading && icon && iconPosition === 'left' && renderIcon(icon)}
        {children}
        {!loading && icon && iconPosition === 'right' && renderIcon(icon)}
      </button>
    </>
  )
})

Button.displayName = 'Button'

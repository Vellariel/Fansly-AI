import React, { forwardRef, useState } from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  icon?: React.ReactNode
  iconPosition?: 'left' | 'right'
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'filled'
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  hint,
  icon,
  iconPosition = 'left',
  size = 'md',
  variant = 'default',
  disabled,
  style,
  className,
  ...props
}, ref) => {
  const [isFocused, setIsFocused] = useState(false)
  const { theme } = useTheme()

  const sizes = {
    sm: {
      height: design.components.input.height.sm,
      padding: '0 12px',
      fontSize: design.typography.fontSize.sm,
    },
    md: {
      height: design.components.input.height.md,
      padding: '0 16px',
      fontSize: design.typography.fontSize.base,
    },
    lg: {
      height: design.components.input.height.lg,
      padding: '0 20px',
      fontSize: design.typography.fontSize.lg,
    },
  }

  const sizeStyle = sizes[size]

  const getBorderColor = () => {
    if (error) return theme.danger
    if (isFocused) return theme.borderFocus
    return theme.border
  }

  const getBackgroundColor = () => {
    if (disabled) return theme.surfaceElevated
    if (variant === 'filled') return theme.surfaceElevated
    return theme.surface
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: sizeStyle.height,
    padding: icon ? 
      (iconPosition === 'left' ? `0 16px 0 ${parseInt(sizeStyle.height) + 8}px` : `0 ${parseInt(sizeStyle.height) + 8}px 0 16px`) : 
      sizeStyle.padding,
    fontSize: sizeStyle.fontSize,
    fontFamily: design.typography.fontFamily,
    fontWeight: design.typography.fontWeight.regular,
    lineHeight: design.typography.lineHeight.normal,
    color: disabled ? theme.textMuted : theme.text,
    background: getBackgroundColor(),
    border: `1px solid ${getBorderColor()}`,
    borderRadius: design.radius.md,
    outline: 'none',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    boxShadow: isFocused && !error ? `0 0 0 3px ${theme.borderFocus}20` : 'none',
    ...style,
  }

  const containerStyle: React.CSSProperties = {
    position: 'relative',
    width: '100%',
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.medium,
    color: theme.text,
    marginBottom: design.spacing[2],
    userSelect: 'none',
  }

  const iconStyle: React.CSSProperties = {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    [iconPosition]: design.spacing[4],
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: theme.textMuted,
    fontSize: size === 'sm' ? 14 : size === 'md' ? 16 : 18,
    pointerEvents: 'none',
    zIndex: 1,
  }

  const errorStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    color: theme.danger,
    marginTop: design.spacing[1],
    lineHeight: design.typography.lineHeight.tight,
  }

  const hintStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    color: theme.textMuted,
    marginTop: design.spacing[1],
    lineHeight: design.typography.lineHeight.tight,
  }

  return (
    <div style={containerStyle}>
      {label && (
        <label style={labelStyle}>
          {label}
        </label>
      )}
      <div style={{ position: 'relative' }}>
        {icon && (
          <span style={iconStyle}>
            {icon}
          </span>
        )}
        <input
          ref={ref}
          style={inputStyle}
          disabled={disabled}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />
      </div>
      {error && (
        <div style={errorStyle}>
          {error}
        </div>
      )}
      {hint && !error && (
        <div style={hintStyle}>
          {hint}
        </div>
      )}
    </div>
  )
})

Input.displayName = 'Input'

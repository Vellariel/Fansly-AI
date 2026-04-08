import React, { forwardRef, useState } from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  hint?: string
  resize?: 'none' | 'vertical' | 'horizontal' | 'both'
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({
  label,
  error,
  hint,
  resize = 'vertical',
  disabled,
  style,
  className,
  ...props
}, ref) => {
  const [isFocused, setIsFocused] = useState(false)
  const { theme } = useTheme()

  const getBorderColor = () => {
    if (error) return theme.danger
    if (isFocused) return theme.borderFocus
    return theme.border
  }

  const getBackgroundColor = () => {
    if (disabled) return theme.surfaceElevated
    return theme.surface
  }

  const textareaStyle: React.CSSProperties = {
    width: '100%',
    minHeight: '80px',
    padding: '12px 16px',
    fontSize: design.typography.fontSize.base,
    fontFamily: design.typography.fontFamily,
    fontWeight: design.typography.fontWeight.regular,
    lineHeight: design.typography.lineHeight.relaxed,
    color: disabled ? theme.textMuted : theme.text,
    background: getBackgroundColor(),
    border: `1px solid ${getBorderColor()}`,
    borderRadius: design.radius.md,
    outline: 'none',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    boxShadow: isFocused && !error ? `0 0 0 3px ${theme.borderFocus}20` : 'none',
    resize,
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
      <textarea
        ref={ref}
        style={textareaStyle}
        disabled={disabled}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        {...props}
      />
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

Textarea.displayName = 'Textarea'


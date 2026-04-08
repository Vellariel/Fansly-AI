/**
 * Checkbox Component
 * Styled checkbox for consistent look across Mass Messages screen
 */

import React, { useState } from 'react'
import { design } from '../../../design/tokens'
import { useTheme } from '../../../theme/ThemeContext'

interface CheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  hint?: string
}

export const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onChange,
  label,
  disabled,
  hint,
}) => {
  const { theme } = useTheme()
  const [isHovered, setIsHovered] = useState(false)

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[3],
    cursor: disabled ? 'not-allowed' : 'pointer',
    userSelect: 'none',
    opacity: disabled ? 0.5 : 1,
  }

  const checkboxStyle: React.CSSProperties = {
    width: 20,
    height: 20,
    borderRadius: design.radius.base,
    border: `2px solid ${checked ? theme.primary : isHovered && !disabled ? theme.borderFocus : theme.border}`,
    background: checked ? theme.primary : isHovered && !disabled ? theme.surfaceHover : 'transparent',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: `all ${design.animation.duration.fast} ${design.animation.easing.ease}`,
    flexShrink: 0,
  }

  const checkmarkStyle: React.CSSProperties = {
    width: 12,
    height: 12,
    opacity: checked ? 1 : 0,
    transform: checked ? 'scale(1)' : 'scale(0.5)',
    transition: `all ${design.animation.duration.fast} ${design.animation.easing.spring}`,
  }

  const labelStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.base,
    color: theme.text,
    lineHeight: design.typography.lineHeight.normal,
  }

  const hintStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    color: theme.textSecondary,
    marginTop: design.spacing[1],
    lineHeight: design.typography.lineHeight.relaxed,
  }

  const wrapperStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: design.spacing[1],
  }

  return (
    <div style={wrapperStyle}>
      <label 
        style={containerStyle} 
        onClick={(e) => disabled && e.preventDefault()}
        onMouseEnter={() => !disabled && setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div style={checkboxStyle} role="checkbox" aria-checked={checked} aria-disabled={disabled}>
          <svg
            viewBox="0 0 12 12"
            style={checkmarkStyle}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M2 6L5 9L10 3"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          style={{ display: 'none' }}
          aria-label={label}
        />
        <span style={labelStyle}>{label}</span>
      </label>
      {hint && <div style={hintStyle}>{hint}</div>}
    </div>
  )
}


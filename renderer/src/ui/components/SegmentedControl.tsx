/**
 * SegmentedControl Component
 * Beautiful Telegram-style tab switcher
 * Smooth animations, perfect spacing, clean design
 */

import React, { useState } from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'

export interface SegmentedControlOption {
  value: string
  label: string
  icon?: React.ReactNode
}

interface SegmentedControlProps {
  options: SegmentedControlOption[]
  value: string
  onChange: (value: string) => void
  size?: 'sm' | 'md' | 'lg'
}

export const SegmentedControl: React.FC<SegmentedControlProps> = ({
  options,
  value,
  onChange,
  size = 'md',
}) => {
  const { theme } = useTheme()
  const [hoveredValue, setHoveredValue] = useState<string | null>(null)

  const selectedIndex = options.findIndex((opt) => opt.value === value)

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent, currentValue: string) => {
    const currentIndex = options.findIndex((opt) => opt.value === currentValue)
    
    if (e.key === 'ArrowLeft' && currentIndex > 0) {
      e.preventDefault()
      onChange(options[currentIndex - 1].value)
    } else if (e.key === 'ArrowRight' && currentIndex < options.length - 1) {
      e.preventDefault()
      onChange(options[currentIndex + 1].value)
    }
  }

  const sizes = {
    sm: {
      height: 36,
      fontSize: design.typography.fontSize.sm,
      padding: `${design.spacing[1]} ${design.spacing[3]}`,
      gap: design.spacing[1],
      buttonWidth: 90,
    },
    md: {
      height: 44,
      fontSize: design.typography.fontSize.base,
      padding: `${design.spacing[2]} ${design.spacing[4]}`,
      gap: design.spacing[2],
      buttonWidth: 110,
    },
    lg: {
      height: 52,
      fontSize: design.typography.fontSize.lg,
      padding: `${design.spacing[3]} ${design.spacing[5]}`,
      gap: design.spacing[3],
      buttonWidth: 140,
    },
  }

  const sizeConfig = sizes[size]
  const gap = parseInt(design.spacing[1])
  const padding = parseInt(design.spacing[1])

  const containerStyle: React.CSSProperties = {
    display: 'inline-flex',
    background: theme.surfaceElevated,
    border: `1px solid ${theme.border}`,
    borderRadius: design.radius.lg,
    padding: design.spacing[1],
    gap: design.spacing[1],
    position: 'relative',
  }

  const optionStyle = (isSelected: boolean, isHovered: boolean): React.CSSProperties => ({
    position: 'relative',
    height: sizeConfig.height,
    width: sizeConfig.buttonWidth,
    padding: sizeConfig.padding,
    fontSize: sizeConfig.fontSize,
    fontWeight: isSelected ? design.typography.fontWeight.semibold : design.typography.fontWeight.medium,
    color: isSelected ? theme.text : isHovered && !isSelected ? theme.text : theme.textSecondary,
    background: 'transparent',
    border: 'none',
    borderRadius: design.radius.md,
    cursor: 'pointer',
    outline: 'none',
    transition: `all ${design.animation.duration.fast} ${design.animation.easing.ease}`,
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: sizeConfig.gap,
    whiteSpace: 'nowrap',
    userSelect: 'none',
    flexShrink: 0,
  })

  // Calculate indicator position based on selected index
  const indicatorLeft = padding + (sizeConfig.buttonWidth + gap) * selectedIndex
  
  const activeIndicatorStyle: React.CSSProperties = {
    position: 'absolute',
    top: padding,
    left: indicatorLeft,
    width: sizeConfig.buttonWidth,
    height: `calc(100% - ${padding * 2}px)`,
    background: theme.surface,
    borderRadius: design.radius.md,
    boxShadow: `0 2px 4px rgba(0, 0, 0, 0.08), 0 0 0 1px ${theme.borderSubtle}`,
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.spring}`,
    zIndex: 1,
  }

  return (
    <div style={containerStyle} role="tablist">
      {/* Animated indicator */}
      <div style={activeIndicatorStyle} aria-hidden="true" />

      {/* Options */}
      {options.map((option) => {
        const isSelected = option.value === value
        const isHovered = hoveredValue === option.value

        return (
          <button
            key={option.value}
            type="button"
            style={optionStyle(isSelected, isHovered)}
            onClick={() => onChange(option.value)}
            onMouseEnter={() => setHoveredValue(option.value)}
            onMouseLeave={() => setHoveredValue(null)}
            onKeyDown={(e) => handleKeyDown(e, option.value)}
            role="tab"
            aria-selected={isSelected}
            aria-controls={`panel-${option.value}`}
            tabIndex={isSelected ? 0 : -1}
          >
            {option.icon && (
              <span style={{ display: 'flex', alignItems: 'center', fontSize: sizeConfig.fontSize }}>
                {option.icon}
              </span>
            )}
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}


import React, { forwardRef, useState, useRef, useEffect } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'placeholder'> {
  label?: string
  error?: string
  hint?: string
  options: SelectOption[]
  size?: 'sm' | 'md' | 'lg'
  icon?: React.ReactNode
  placeholder?: string
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(({
  label,
  error,
  hint,
  options,
  size = 'md',
  icon,
  disabled,
  value,
  onChange,
  style,
  placeholder = 'Select an option',
  ...props
}, ref) => {
  const [isOpen, setIsOpen] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [hoveredIndex, setHoveredIndex] = useState(-1)
  const containerRef = useRef<HTMLDivElement>(null)
  const { theme } = useTheme()
  const shadow = useShadow()

  const sizes = {
    sm: {
      height: design.components.input.height.sm,
      padding: '0 32px 0 12px',
      fontSize: design.typography.fontSize.sm,
    },
    md: {
      height: design.components.input.height.md,
      padding: '0 40px 0 16px',
      fontSize: design.typography.fontSize.base,
    },
    lg: {
      height: design.components.input.height.lg,
      padding: '0 48px 0 20px',
      fontSize: design.typography.fontSize.lg,
    },
  }

  const sizeStyle = sizes[size]

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const getBorderColor = () => {
    if (error) return theme.danger
    if (isFocused || isOpen) return theme.borderFocus
    return theme.border
  }

  const selectedOption = options.find(option => option.value === value)

  const selectStyle: React.CSSProperties = {
    width: '100%',
    height: sizeStyle.height,
    padding: icon ? `0 40px 0 ${parseInt(sizeStyle.height) + 8}px` : sizeStyle.padding,
    fontSize: sizeStyle.fontSize,
    fontFamily: design.typography.fontFamily,
    fontWeight: design.typography.fontWeight.regular,
    lineHeight: design.typography.lineHeight.normal,
    color: disabled ? theme.textMuted : theme.text,
    background: disabled ? theme.surfaceElevated : theme.surface,
    border: `1px solid ${getBorderColor()}`,
    borderRadius: design.radius.md,
    outline: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    boxShadow: (isFocused || isOpen) && !error ? `0 0 0 3px ${theme.borderFocus}20` : 'none',
    display: 'flex',
    alignItems: 'center',
    ...style,
  }

  const dropdownStyle: React.CSSProperties = {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: '4px',
    background: theme.surface,
    border: `1px solid ${theme.border}`,
    borderRadius: design.radius.lg,
    boxShadow: shadow.lg,
    zIndex: design.zIndex.dropdown,
    overflow: 'hidden',
    backdropFilter: 'blur(20px)',
    opacity: isOpen ? 1 : 0,
    transform: isOpen ? 'translateY(0) scale(1)' : 'translateY(-8px) scale(0.96)',
    transformOrigin: 'top',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.spring}`,
    visibility: isOpen ? 'visible' : 'hidden',
  }

  const optionStyle = (index: number, isSelected: boolean, isDisabled: boolean): React.CSSProperties => ({
    padding: `${design.spacing[3]} ${design.spacing[4]}`,
    fontSize: sizeStyle.fontSize,
    fontFamily: design.typography.fontFamily,
    fontWeight: isSelected ? design.typography.fontWeight.medium : design.typography.fontWeight.regular,
    color: isDisabled ? theme.textMuted : isSelected ? theme.primary : theme.text,
    background: index === hoveredIndex ? theme.surfaceHover : 'transparent',
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    transition: `all ${design.animation.duration.fast} ${design.animation.easing.ease}`,
    borderBottom: index < options.length - 1 ? `1px solid ${theme.borderSubtle}` : 'none',
  })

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
    left: design.spacing[4],
    transform: 'translateY(-50%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: theme.textMuted,
    fontSize: size === 'sm' ? 14 : size === 'md' ? 16 : 18,
    pointerEvents: 'none',
    zIndex: 1,
  }

  const arrowStyle: React.CSSProperties = {
    position: 'absolute',
    top: '50%',
    right: design.spacing[4],
    transform: `translateY(-50%) rotate(${isOpen ? '180deg' : '0deg'})`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: theme.textMuted,
    fontSize: size === 'sm' ? 12 : size === 'md' ? 14 : 16,
    pointerEvents: 'none',
    transition: `transform ${design.animation.duration.normal} ${design.animation.easing.ease}`,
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

  const handleOptionClick = (optionValue: string, optionDisabled?: boolean) => {
    if (optionDisabled || disabled) return
    
    // Create synthetic event for compatibility
    const syntheticEvent = {
      target: { value: optionValue },
      currentTarget: { value: optionValue },
    } as React.ChangeEvent<HTMLSelectElement>
    
    onChange?.(syntheticEvent)
    setIsOpen(false)
    setIsFocused(false)
    setHoveredIndex(-1)
  }

  const handleToggle = () => {
    if (disabled) return
    const newIsOpen = !isOpen
    setIsOpen(newIsOpen)
    setIsFocused(newIsOpen)
    if (!newIsOpen) setHoveredIndex(-1)
    
    // Smooth scroll approach: scroll modal content when dropdown opens
    if (newIsOpen && containerRef.current) {
      setTimeout(() => {
        if (!containerRef.current) return
        
        let modalBody = containerRef.current.parentElement
        while (modalBody) {
          const computedStyle = window.getComputedStyle(modalBody)
          if (computedStyle.overflow === 'auto' || computedStyle.overflowY === 'auto') {
            // Smooth scroll down to give dropdown space
            modalBody.scrollBy({
              top: 80, // Scroll down 80px to create space
              behavior: 'smooth'
            })
            break
          }
          modalBody = modalBody.parentElement
        }
      }, 50) // Small delay to ensure dropdown is rendering
    }
  }

  return (
    <div style={containerStyle} ref={containerRef}>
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
        
        {/* Custom select trigger */}
        <div
          style={selectStyle}
          onClick={handleToggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              handleToggle()
            }
          }}
          tabIndex={disabled ? -1 : 0}
          role="combobox"
          aria-expanded={isOpen}
          aria-disabled={disabled}
        >
          <span style={{ 
            flex: 1, 
            overflow: 'hidden', 
            textOverflow: 'ellipsis', 
            whiteSpace: 'nowrap',
            color: selectedOption ? theme.text : theme.textMuted,
          }}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        {/* Hidden select for form compatibility */}
        <select
          ref={ref}
          value={value}
          onChange={() => {}} // Handled by custom logic
          style={{ display: 'none' }}
          tabIndex={-1}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <span style={arrowStyle}>
          ▼
        </span>

        {/* Custom dropdown */}
        <div style={dropdownStyle}>
          {options.map((option, index) => (
            <div
              key={option.value}
              style={optionStyle(index, option.value === value, option.disabled)}
              onClick={() => handleOptionClick(option.value, option.disabled)}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(-1)}
              role="option"
              aria-selected={option.value === value}
            >
              {option.label}
            </div>
          ))}
        </div>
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

Select.displayName = 'Select'

import React, { useState, useEffect } from 'react'
import { useTheme } from '../theme/ThemeContext'
import { design } from '../design/tokens'

/**
 * Custom Title Bar Component
 * Modern, minimalist design inspired by Discord, VS Code, and Telegram Desktop
 * Features smooth animations, perfect proportions, and elegant interactions
 */
export const TitleBar: React.FC = () => {
  const { theme } = useTheme()
  const [isMaximized, setIsMaximized] = useState(false)

  // Check initial maximized state
  useEffect(() => {
    const checkMaximized = async () => {
      try {
        const maximized = await window.api.window.isMaximized()
        setIsMaximized(maximized)
      } catch (error) {
        console.error('Failed to check window state:', error)
      }
    }
    checkMaximized()
  }, [])

  // Double-click to maximize/restore
  const handleDoubleClick = () => {
    handleMaximize()
  }

  const handleMinimize = async () => {
    try {
      await window.api.window.minimize()
    } catch (error) {
      console.error('Failed to minimize window:', error)
    }
  }

  const handleMaximize = async () => {
    try {
      await window.api.window.maximize()
      // Toggle state immediately for better UX
      setIsMaximized(!isMaximized)
      
      // Verify actual state after a short delay
      setTimeout(async () => {
        try {
          const maximized = await window.api.window.isMaximized()
          setIsMaximized(maximized)
        } catch {}
      }, 100)
    } catch (error) {
      console.error('Failed to maximize window:', error)
    }
  }

  const handleClose = async () => {
    try {
      await window.api.window.close()
    } catch (error) {
      console.error('Failed to close window:', error)
    }
  }

  const titleBarStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    height: 40,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: theme.surface,
    borderBottom: `1px solid ${theme.borderSubtle}`,
    WebkitAppRegion: 'drag' as any, // Allow dragging to move window
    userSelect: 'none',
    zIndex: design.zIndex.sticky,
    transition: `background ${design.animation.duration.normal} ${design.animation.easing.ease}`,
  }

  const controlsContainerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'stretch',
    height: '100%',
    WebkitAppRegion: 'no-drag' as any, // Buttons should not drag
  }

  const windowButtonBaseStyle: React.CSSProperties = {
    width: 48,
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    transition: `background-color ${design.animation.duration.fast} ${design.animation.easing.ease}`,
    outline: 'none',
    padding: 0,
    position: 'relative',
  }

  const iconBaseStyle: React.CSSProperties = {
    width: 10,
    height: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  }

  // Hover states
  const [minimizeHover, setMinimizeHover] = useState(false)
  const [maximizeHover, setMaximizeHover] = useState(false)
  const [closeHover, setCloseHover] = useState(false)

  // Window control button style generator
  const getButtonStyle = (isHover: boolean, isClose?: boolean): React.CSSProperties => ({
    ...windowButtonBaseStyle,
    backgroundColor: isHover 
      ? (isClose ? '#e81123' : theme.surfaceHover)
      : 'transparent',
  })

  // SVG icon color - softer by default, bright on hover
  const getIconColor = (isHover: boolean, isClose?: boolean) => {
    if (isClose && isHover) return '#ffffff'
    return isHover ? theme.text : theme.textSecondary
  }

  return (
    <div style={titleBarStyle} onDoubleClick={handleDoubleClick}>
      {/* Empty space for dragging - no icon or title */}
      <div style={{ flex: 1 }} />
      
      <div style={controlsContainerStyle}>
        {/* Minimize Button */}
        <button
          style={getButtonStyle(minimizeHover)}
          onMouseEnter={() => setMinimizeHover(true)}
          onMouseLeave={() => setMinimizeHover(false)}
          onClick={handleMinimize}
          aria-label="Minimize"
          title="Minimize"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" style={iconBaseStyle}>
            <rect
              x="0"
              y="4"
              width="10"
              height="1"
              fill={getIconColor(minimizeHover)}
            />
          </svg>
        </button>

        {/* Maximize/Restore Button */}
        <button
          style={getButtonStyle(maximizeHover)}
          onMouseEnter={() => setMaximizeHover(true)}
          onMouseLeave={() => setMaximizeHover(false)}
          onClick={handleMaximize}
          aria-label={isMaximized ? 'Restore' : 'Maximize'}
          title={isMaximized ? 'Restore Down' : 'Maximize'}
        >
          {isMaximized ? (
            // Restore icon - two overlapping rectangles for clarity
            <svg width="10" height="10" viewBox="0 0 10 10" style={iconBaseStyle}>
              <g fill="none" stroke={getIconColor(maximizeHover)} strokeWidth="1">
                <rect x="1" y="3" width="6" height="6" />
                <path d="M 3 3 L 3 1 L 9 1 L 9 7 L 7 7" />
              </g>
            </svg>
          ) : (
            // Maximize icon - clean single square
            <svg width="10" height="10" viewBox="0 0 10 10" style={iconBaseStyle}>
              <rect
                x="0.5"
                y="0.5"
                width="9"
                height="9"
                fill="none"
                stroke={getIconColor(maximizeHover)}
                strokeWidth="1"
              />
            </svg>
          )}
        </button>

        {/* Close Button */}
        <button
          style={getButtonStyle(closeHover, true)}
          onMouseEnter={() => setCloseHover(true)}
          onMouseLeave={() => setCloseHover(false)}
          onClick={handleClose}
          aria-label="Close"
          title="Close"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" style={iconBaseStyle}>
            <path
              d="M 0 0 L 10 10 M 10 0 L 0 10"
              stroke={getIconColor(closeHover, true)}
              strokeWidth="1"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  )
}


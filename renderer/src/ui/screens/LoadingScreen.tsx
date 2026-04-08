import React from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'

export const LoadingScreen: React.FC = () => {
  const { theme } = useTheme()
  
  const containerStyle: React.CSSProperties = {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: theme.background,
    flexDirection: 'column',
    gap: design.spacing[6],
  }

  const spinnerStyle: React.CSSProperties = {
    width: '40px',
    height: '40px',
    border: `3px solid ${theme.borderSubtle}`,
    borderTopColor: theme.primary,
    borderRadius: '50%',
    animation: `fadeIn ${design.animation.duration.normal} ${design.animation.easing.ease} forwards, spin 1s linear infinite`,
    animationDelay: '0.5s',
    opacity: 0,
  }

  const textStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.base,
    color: theme.textSecondary,
    fontWeight: design.typography.fontWeight.medium,
    opacity: 0,
    animation: `fadeIn ${design.animation.duration.normal} ${design.animation.easing.ease} forwards`,
    animationDelay: '1s',
  }


  return (
    <div style={containerStyle}>
      
      <div style={spinnerStyle} />
      
      <div style={textStyle}>
        Loading...
      </div>
    </div>
  )
}

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { themes, type Theme } from '../design/tokens'

export type ThemeMode = 'light' | 'dark'

interface ThemeContextType {
  mode: ThemeMode
  theme: Theme
  setMode: (mode: ThemeMode) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | null>(null)

interface ThemeProviderProps {
  children: ReactNode
  defaultMode?: ThemeMode
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ 
  children, 
  defaultMode = 'dark' // Дефолт - темная тема для эталонного качества
}) => {
  const [mode, setModeState] = useState<ThemeMode>(defaultMode)

  // Инициализация из .env (THEME_MODE)
  useEffect(() => {
    let cancelled = false
    const init = async () => {
      try {
        const saved = await window.api.readEnv('THEME_MODE')
        const normalized = (saved || '').toString().toLowerCase()
        if (!cancelled && (normalized === 'light' || normalized === 'dark')) {
          setModeState(normalized as ThemeMode)
        }
      } catch {}
    }
    init()
    return () => { cancelled = true }
  }, [defaultMode])

  // Сохранение темы в .env и отражение в DOM
  useEffect(() => {
    let cancelled = false
    const persist = async () => {
      try { await window.api.saveEnv('THEME_MODE', mode) } catch {}
      try { if (!cancelled) document.documentElement.setAttribute('data-theme', mode) } catch {}
    }
    persist()
    return () => { cancelled = true }
  }, [mode])

  const setMode = (newMode: ThemeMode) => {
    setModeState(newMode)
  }

  const toggleTheme = () => {
    setModeState(prev => prev === 'light' ? 'dark' : 'light')
  }

  const theme = themes[mode]

  const contextValue: ThemeContextType = {
    mode,
    theme,
    setMode,
    toggleTheme,
  }

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

// Hook для получения теневой системы в зависимости от темы
export const useShadow = () => {
  const { mode } = useTheme()
  return mode === 'dark' ? themes.dark.shadow : themes.light.shadow
}

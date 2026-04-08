import React, { createContext, useContext } from 'react'
import type { Screen } from './App'

interface ScreenCtxValue {
  screen: Screen
  setScreen: (s: Screen) => void
}

const ScreenCtx = createContext<ScreenCtxValue | null>(null)

export const ScreenProvider: React.FC<{ screen: Screen, setScreen: (s: Screen) => void, children: React.ReactNode }> = ({ screen, setScreen, children }) => {
  return (
    <ScreenCtx.Provider value={{ screen, setScreen }}>
      {children}
    </ScreenCtx.Provider>
  )
}

export function useScreen(): ScreenCtxValue {
  const ctx = useContext(ScreenCtx)
  if (!ctx) throw new Error('useScreen must be used within ScreenProvider')
  return ctx
}



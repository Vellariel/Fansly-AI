/**
 * useToast Hook
 * Simple toast notification system with proper cleanup
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import type { ToastNotification } from '../types'
import { UI } from '../constants'

interface UseToastResult {
  toasts: ToastNotification[]
  showToast: (message: string, type?: ToastNotification['type'], duration?: number) => void
  hideToast: (id: string) => void
}

export function useToast(): UseToastResult {
  const [toasts, setToasts] = useState<ToastNotification[]>([])
  const timeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map())

  // Cleanup all timeouts on unmount
  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((timeout) => clearTimeout(timeout))
      timeoutsRef.current.clear()
    }
  }, [])

  const showToast = useCallback(
    (
      message: string,
      type: ToastNotification['type'] = 'success',
      duration: number = UI.TOAST_DURATION
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const toast: ToastNotification = { id, message, type, duration }

      setToasts((prev) => [...prev, toast])

      // Store timeout reference for cleanup
      const timeout = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
        timeoutsRef.current.delete(id)
      }, duration)

      timeoutsRef.current.set(id, timeout)
    },
    []
  )

  const hideToast = useCallback((id: string) => {
    // Clear timeout if exists
    const timeout = timeoutsRef.current.get(id)
    if (timeout) {
      clearTimeout(timeout)
      timeoutsRef.current.delete(id)
    }
    
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  return {
    toasts,
    showToast,
    hideToast,
  }
}


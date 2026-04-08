/**
 * useWorkers Hook
 * Fetches available workers for mass message table assignment
 */

import { useState, useEffect } from 'react'
import type { WorkerOption } from '../types'

interface UseWorkersResult {
  workers: WorkerOption[]
  isLoading: boolean
  error: string | null
}

export function useWorkers(): UseWorkersResult {
  const [workers, setWorkers] = useState<WorkerOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchWorkers = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const result = await window.api.workers.list()
        const mapped = result.map((w: any) => ({
          uid: w.uid,
          name: w.name,
        }))
        setWorkers(mapped)
      } catch (e: any) {
        setError(e?.message || 'Failed to load workers')
        setWorkers([])
      } finally {
        setIsLoading(false)
      }
    }

    fetchWorkers()
  }, [])

  return {
    workers,
    isLoading,
    error,
  }
}


/**
 * useMassMessageTables Hook
 * Manages server state for mass message tables
 * Simple, no dependencies - manual cache management
 */

import { useState, useEffect, useCallback } from 'react'
import type { MassMessageTableSummary } from '../types'

interface UseMassMessageTablesResult {
  tables: MassMessageTableSummary[]
  isLoading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useMassMessageTables(): UseMassMessageTablesResult {
  const [tables, setTables] = useState<MassMessageTableSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTables = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const result = await window.api.massMessages.listTables()
      setTables(result)
    } catch (e: any) {
      setError(e?.message || 'Failed to load tables')
      setTables([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTables()
    
    // Auto-refresh every 60 seconds to keep nextRun times up-to-date
    // This ensures UI shows correct "Next Run" even if user stays on screen
    const interval = setInterval(() => {
      fetchTables()
    }, 60000) // 1 minute
    
    return () => clearInterval(interval)
  }, [fetchTables])

  return {
    tables,
    isLoading,
    error,
    refetch: fetchTables,
  }
}

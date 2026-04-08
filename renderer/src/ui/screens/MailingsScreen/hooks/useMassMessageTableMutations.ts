/**
 * useMassMessageTableMutations Hook
 * Handles create, update, delete operations for mass message tables
 */

import { useState, useCallback } from 'react'
import type { MassMessageTable } from '../types'

interface MutationState {
  isLoading: boolean
  error: string | null
}

interface UseMassMessageTableMutationsResult {
  createTable: (data: Omit<MassMessageTable, 'id' | 'createdAt' | 'updatedAt'>) => Promise<MassMessageTable>
  updateTable: (id: string, data: Partial<MassMessageTable>) => Promise<MassMessageTable>
  deleteTable: (id: string) => Promise<void>
  importTable: (data: any) => Promise<MassMessageTable>
  exportTable: (id: string) => Promise<MassMessageTable>
  createState: MutationState
  updateState: MutationState
  deleteState: MutationState
}

export function useMassMessageTableMutations(): UseMassMessageTableMutationsResult {
  const [createState, setCreateState] = useState<MutationState>({
    isLoading: false,
    error: null,
  })

  const [updateState, setUpdateState] = useState<MutationState>({
    isLoading: false,
    error: null,
  })

  const [deleteState, setDeleteState] = useState<MutationState>({
    isLoading: false,
    error: null,
  })

  const createTable = useCallback(
    async (data: Omit<MassMessageTable, 'id' | 'createdAt' | 'updatedAt'>) => {
      try {
        setCreateState({ isLoading: true, error: null })
        const result = await window.api.massMessages.createTable(data as any)
        setCreateState({ isLoading: false, error: null })
        return result
      } catch (e: any) {
        const error = e?.message || 'Failed to create table'
        setCreateState({ isLoading: false, error })
        throw new Error(error)
      }
    },
    []
  )

  const updateTable = useCallback(
    async (id: string, data: Partial<MassMessageTable>) => {
      try {
        setUpdateState({ isLoading: true, error: null })
        const result = await window.api.massMessages.updateTable(id, data as any)
        setUpdateState({ isLoading: false, error: null })
        return result
      } catch (e: any) {
        const error = e?.message || 'Failed to update table'
        setUpdateState({ isLoading: false, error })
        throw new Error(error)
      }
    },
    []
  )

  const deleteTable = useCallback(async (id: string) => {
    try {
      setDeleteState({ isLoading: true, error: null })
      await window.api.massMessages.deleteTable(id)
      setDeleteState({ isLoading: false, error: null })
    } catch (e: any) {
      const error = e?.message || 'Failed to delete table'
      setDeleteState({ isLoading: false, error })
      throw new Error(error)
    }
  }, [])

  const importTable = useCallback(async (data: any) => {
    try {
      setCreateState({ isLoading: true, error: null })
      const result = await window.api.massMessages.importTable(data)
      setCreateState({ isLoading: false, error: null })
      return result
    } catch (e: any) {
      const error = e?.message || 'Failed to import table'
      setCreateState({ isLoading: false, error })
      throw new Error(error)
    }
  }, [])

  const exportTable = useCallback(async (id: string) => {
    try {
      const result = await window.api.massMessages.exportTable(id)
      return result
    } catch (e: any) {
      throw new Error(e?.message || 'Failed to export table')
    }
  }, [])

  return {
    createTable,
    updateTable,
    deleteTable,
    importTable,
    exportTable,
    createState,
    updateState,
    deleteState,
  }
}


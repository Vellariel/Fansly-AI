/**
 * MassMessagesScreen - Mass Messages Management
 * Clean, professional interface for scheduled mass messages
 * Telegram-style excellence: minimal, functional, beautiful
 */

import React, { useState, useCallback, useEffect } from 'react'
import { design } from '../../design/tokens'
import { useTheme, useShadow } from '../../theme/ThemeContext'
import { useConfirmDialog } from '../../ConfirmDialogContext'
import { useScreen } from '../../ScreenContext'
import { SegmentedControl } from '../../components'
import { MassMessagesListView } from './views/MassMessagesListView'
import { MassMessagesEditView } from './views/MassMessagesEditView'
import { ToastContainer } from './components/ToastContainer'
import { useMassMessageTables } from './hooks/useMassMessageTables'
import { useMassMessageTableMutations } from './hooks/useMassMessageTableMutations'
import { useWorkers } from './hooks/useWorkers'
import { useToast } from './hooks/useToast'
import type { ViewMode, EditableMassMessageTable, WorkerOption } from './types'
import { MESSAGES, UI } from './constants'

export const MassMessagesScreen: React.FC = () => {
  const { theme } = useTheme()
  const shadow = useShadow()
  const { confirm } = useConfirmDialog()
  const { setScreen } = useScreen()

  // State
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // Data hooks
  const { tables, isLoading: tablesLoading, error: tablesError, refetch: refetchTables } = useMassMessageTables()
  const { workers, isLoading: workersLoading, error: workersError } = useWorkers()
  const {
    createTable,
    updateTable,
    deleteTable,
    importTable,
    exportTable,
    createState,
    updateState,
    deleteState,
  } = useMassMessageTableMutations()
  const { toasts, showToast, hideToast } = useToast()

  // Navigate to create mode
  const handleCreateNew = useCallback(() => {
    // Check if workers are available
    if (workers.length === 0) {
      showToast('Please create a worker first before setting up mass messages', 'info')
      return
    }
    
    setSelectedTableId(null)
    setViewMode('create')
    setHasUnsavedChanges(false)
  }, [workers, showToast])

  // Navigate to edit mode
  const handleEdit = useCallback(async (id: string) => {
    // Check for unsaved changes before switching tables
    if (hasUnsavedChanges && selectedTableId && selectedTableId !== id) {
      const confirmed = await confirm({
        title: 'Unsaved Changes',
        message: 'You have unsaved changes in the current table that will be lost. Continue anyway?',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep Editing',
        variant: 'warning',
      })
      if (!confirmed) return
    }
    
    setSelectedTableId(id)
    setViewMode('edit')
    setHasUnsavedChanges(false)
  }, [hasUnsavedChanges, selectedTableId, confirm])

  // Navigate back to list
  const handleBackToList = useCallback(() => {
    setSelectedTableId(null)
    setViewMode('list')
    setHasUnsavedChanges(false)
  }, [])

  // Save (create or update)
  const handleSave = useCallback(
    async (data: EditableMassMessageTable) => {
      try {
        if (data.id) {
          // Update existing
          await updateTable(data.id, data)
          setHasUnsavedChanges(false)
          showToast(MESSAGES.SAVE_SUCCESS, 'success')
        } else {
          // Create new
          const created = await createTable(data as any)
          setSelectedTableId(created.id)
          setViewMode('edit')
          setHasUnsavedChanges(false)
          showToast(MESSAGES.SAVE_SUCCESS, 'success')
        }
        await refetchTables()
      } catch (e: any) {
        showToast(e?.message || 'Failed to save', 'error')
        throw e
      }
    },
    [updateTable, createTable, refetchTables, showToast]
  )

  // Delete
  const handleDelete = useCallback(
    async (id: string) => {
      // Prevent multiple deletes
      if (deleteState.isLoading) return
      
      const confirmed = await confirm({
        title: 'Delete Table',
        message: 'Are you sure you want to delete this mass message table? This action cannot be undone.',
        confirmLabel: 'Delete',
        cancelLabel: 'Cancel',
        variant: 'danger',
      })
      if (!confirmed) return

      try {
        await deleteTable(id)
        showToast(MESSAGES.DELETE_SUCCESS, 'success')
        await refetchTables()
        
        // If we deleted the currently selected table, go back to list
        if (id === selectedTableId) {
          setHasUnsavedChanges(false)
          handleBackToList()
        }
      } catch (e: any) {
        showToast(e?.message || 'Failed to delete', 'error')
      }
    },
    [deleteTable, refetchTables, showToast, selectedTableId, handleBackToList, deleteState.isLoading, confirm]
  )

  // Export
  const handleExport = useCallback(
    async (id: string) => {
      try {
        const data = await exportTable(id)
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: 'application/json',
        })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        // Sanitize filename: remove special chars, limit length
        const safeName = (data.name || 'mass-message-table')
          .replace(/[^a-zA-Z0-9-_]/g, '-')
          .slice(0, 50)
        a.download = `${safeName}.json`
        a.click()
        URL.revokeObjectURL(url)
        showToast('Exported successfully', 'success')
      } catch (e: any) {
        showToast(e?.message || 'Failed to export', 'error')
      }
    },
    [exportTable, showToast]
  )

  // Import
  const handleImport = useCallback(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return

      try {
        const text = await file.text()
        let json: any
        try {
          json = JSON.parse(text)
        } catch {
          showToast('Invalid JSON file', 'error')
          return
        }

        const imported = await importTable(json)
        
        // Check if imported table references non-existent worker
        const workerExists = workers.some((w) => w.uid === imported.workerUid)
        if (!workerExists) {
          showToast(
            `Table imported, but worker not found. Please assign a valid worker.`,
            'info'
          )
        } else {
          showToast(MESSAGES.IMPORT_SUCCESS, 'success')
        }
        
        await refetchTables()
        
        // Open imported table in edit mode
        setSelectedTableId(imported.id)
        setViewMode('edit')
        setHasUnsavedChanges(false)
      } catch (e: any) {
        showToast(e?.message || 'Failed to import', 'error')
      }
    }
    input.click()
  }, [importTable, refetchTables, showToast, workers])

  // Prepare data for edit view
  const getEditViewData = useCallback(async (): Promise<EditableMassMessageTable | null> => {
    if (!selectedTableId) {
      // Create mode
      return {
        name: '',
        workerUid: '',
        includeFollowers: false,
        excludeOfflineUsers: false,
        includeLists: '',
        excludeLists: '',
        timeZone: 'Europe/Moscow',
        rules: [],
        permissionsPreset: '',
        autoCleanup: false,
      }
    }

    // Edit mode - fetch full table data
    try {
      const fullData = await window.api.massMessages.getTable(selectedTableId)
      return fullData
    } catch (e) {
      showToast('Failed to load table', 'error')
      handleBackToList()
      return null
    }
  }, [selectedTableId, workers, showToast, handleBackToList])

  // Styles
  const containerStyle: React.CSSProperties = {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    background: theme.background,
  }

  const headerStyle: React.CSSProperties = {
    padding: `${design.spacing[7]} ${design.spacing[8]} ${design.spacing[6]}`,
    borderBottom: `1px solid ${theme.border}`,
    background: theme.surface,
    flexShrink: 0,
    boxShadow: shadow.sm,
  }

  const headerContentStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: UI.CONTENT_MAX_WIDTH,
    margin: '0 auto',
    width: '100%',
  }

  const contentStyle: React.CSSProperties = {
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  }

  // Render appropriate view
  const renderView = () => {
    if (viewMode === 'list') {
      return (
        <MassMessagesListView
          tables={tables}
          workers={workers}
          isLoading={tablesLoading || workersLoading}
          error={tablesError || workersError}
          onCreateNew={handleCreateNew}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onImport={handleImport}
          onNavigateToWorkers={() => setScreen('workers')}
        />
      )
    }

    // Edit or Create view
    return (
      <EditViewWrapper
        selectedTableId={selectedTableId}
        workers={workers}
        isLoading={workersLoading}
        isSaving={createState.isLoading || updateState.isLoading}
        onSave={handleSave}
        onCancel={handleBackToList}
        onDelete={selectedTableId ? () => handleDelete(selectedTableId) : undefined}
        onExport={selectedTableId ? () => handleExport(selectedTableId) : undefined}
        onValidationError={(msg) => showToast(msg, 'error')}
        onChangesStateChange={setHasUnsavedChanges}
        loadData={getEditViewData}
      />
    )
  }

  return (
    <div style={containerStyle}>
      {/* Header with navigation */}
      <div style={headerStyle}>
        <div style={headerContentStyle}>
          <SegmentedControl
            options={[
              { value: 'workers', label: 'Workers' },
              { value: 'massMessages', label: 'Mass Messages' },
            ]}
            value="massMessages"
            onChange={async (newValue) => {
              if (newValue === 'workers') {
                // Check for unsaved changes in edit view
                if (viewMode !== 'list' && hasUnsavedChanges) {
                  const confirmed = await confirm({
                    title: 'Unsaved Changes',
                    message: 'You have unsaved changes that will be lost. Are you sure you want to leave?',
                    confirmLabel: 'Leave',
                    cancelLabel: 'Stay',
                    variant: 'warning',
                  })
                  if (!confirmed) return
                }
                setScreen('workers')
              }
            }}
            size="lg"
          />
          
          {/* Placeholder for balance */}
          <div style={{ width: 200 }} />
        </div>
      </div>

      {/* Main content */}
      <div style={contentStyle} key={viewMode}>
        {renderView()}
      </div>

      {/* Toast notifications */}
      <ToastContainer toasts={toasts} onDismiss={hideToast} />
    </div>
  )
}

// Wrapper to handle async data loading for edit view
interface EditViewWrapperProps {
  selectedTableId: string | null
  workers: WorkerOption[]
  isLoading: boolean
  isSaving: boolean
  onSave: (data: EditableMassMessageTable) => Promise<void>
  onCancel: () => void
  onDelete?: () => void
  onExport?: () => void
  onValidationError?: (message: string) => void
  onChangesStateChange?: (hasChanges: boolean) => void
  loadData: () => Promise<EditableMassMessageTable | null>
}

const EditViewWrapper: React.FC<EditViewWrapperProps> = ({
  selectedTableId,
  workers,
  isLoading,
  isSaving,
  onSave,
  onCancel,
  onDelete,
  onExport,
  onValidationError,
  onChangesStateChange,
  loadData,
}) => {
  const [data, setData] = useState<EditableMassMessageTable | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    
    const load = async () => {
      setLoading(true)
      const result = await loadData()
      
      // Only update state if not cancelled (component still mounted and same table)
      if (!cancelled) {
        setData(result)
        setLoading(false)
      }
    }
    
    load()
    
    // Cleanup: mark as cancelled if selectedTableId changes or unmount
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTableId])

  return (
    <MassMessagesEditView
      initialData={data}
      workers={workers}
      isLoading={loading || isLoading}
      isSaving={isSaving}
      onSave={onSave}
      onCancel={onCancel}
      onDelete={onDelete}
      onExport={onExport}
      onValidationError={onValidationError}
      onChangesStateChange={onChangesStateChange}
    />
  )
}


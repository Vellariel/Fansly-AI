import React, { useEffect, useState, useCallback } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'
import { useConfirmDialog } from '../ConfirmDialogContext'
import { Button, Card, CardContent, SegmentedControl, EmptyState } from '../components'
import { PlusIcon, SettingsIcon, SunIcon, MoonIcon, CpuIcon } from '../icons'
import { useScreen } from '../ScreenContext'
import { WorkerListItem } from '../components/WorkerListItem'
import { WorkerConfigModal } from '../components/WorkerConfigModal'
import { SettingsModal } from '../components/SettingsModal'

export interface WorkerData {
  uid: string
  name: string
  createdAt: string
  running: boolean
  stopped?: boolean
  profileId?: string
  configId?: string
  lastError?: string
  lastErrorAt?: string
}

export interface ConfigData {
  id: string
  name: string
  model: string
}

export const WorkersScreen: React.FC = () => {
  const [workers, setWorkers] = useState<WorkerData[]>([])
  const [configs, setConfigs] = useState<ConfigData[]>([])
  const [loading, setLoading] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [workerConfigOpen, setWorkerConfigOpen] = useState(false)
  const [selectedWorker, setSelectedWorker] = useState<WorkerData | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  
  const { theme, mode, toggleTheme } = useTheme()
  const shadow = useShadow()
  const { setScreen } = useScreen()
  const { confirm } = useConfirmDialog()

  const loadWorkers = useCallback(async () => {
    try {
      const result = await window.api.workers.list()
      setWorkers(result.sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
    } catch (err: any) {
      console.error('Failed to load workers:', err)
      setError('Failed to load workers')
    }
  }, [])

  const loadConfigs = useCallback(async () => {
    try {
      const result = await window.api.configs.list()
      setConfigs(result)
    } catch (err: any) {
      console.error('Failed to load configs:', err)
      // Don't set error for configs as they're optional
    }
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    await Promise.all([loadWorkers(), loadConfigs()])
    setLoading(false)
  }, [loadWorkers, loadConfigs])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Auto-refresh workers every 3 seconds
  useEffect(() => {
    const interval = setInterval(loadWorkers, 3000)
    return () => clearInterval(interval)
  }, [loadWorkers])

  // Early/robust refresh of configs on cold start or mismatch
  useEffect(() => {
    const needConfigs = () => {
      if (configs.length === 0) return true
      // If any worker references configId not present in configs, refresh
      for (const w of workers) {
        if (w.configId && !configs.find(c => c.id === w.configId)) return true
      }
      return false
    }
    
    if (!needConfigs()) return
    
    let attempts = 0
    const interval = setInterval(async () => {
      attempts++
      try { await loadConfigs() } catch {}
      if (attempts >= 5 || !needConfigs()) {
        clearInterval(interval)
      }
    }, 2000)
    
    return () => clearInterval(interval)
  }, [workers, configs, loadConfigs])

  const handleAddWorker = async () => {
    try {
      const newWorker = await window.api.workers.add()
      await Promise.all([loadWorkers(), loadConfigs()])
      
      // Open configuration modal for new worker
      // Use newWorker directly instead of fetching again
      setSelectedWorker(newWorker)
      setWorkerConfigOpen(true)
    } catch (err: any) {
      console.error('Failed to add worker:', err)
      setError('Failed to add worker')
    }
  }

  const handleWorkerStart = async (uid: string) => {
    setActionLoading(true)
    setError('')

    try {
      await window.api.workers.start(uid)
      await loadWorkers()
    } catch (err: any) {
      setError(err?.message || 'Failed to start worker')
    } finally {
      setActionLoading(false)
    }
  }

  const handleWorkerStop = async (uid: string) => {
    setActionLoading(true)
    setError('')

    try {
      await window.api.workers.stop(uid)
      await loadWorkers()
    } catch (err: any) {
      setError(err?.message || 'Failed to stop worker')
    } finally {
      setActionLoading(false)
    }
  }

  const handleWorkerDelete = async (uid: string) => {
    if (actionLoading) return
    
    const worker = workers.find(w => w.uid === uid)
    const workerName = worker?.name || 'this worker'
    
    const confirmed = await confirm({
      title: 'Delete Worker',
      message: `Are you sure you want to delete "${workerName}"? This action cannot be undone.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      variant: 'danger',
    })
    if (!confirmed) return

    setActionLoading(true)
    setError('')

    try {
      await window.api.workers.remove(uid)
      await loadWorkers()
      
      // Close modal if we deleted the currently selected worker
      if (selectedWorker?.uid === uid) {
        setWorkerConfigOpen(false)
        setSelectedWorker(null)
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to delete worker')
    } finally {
      setActionLoading(false)
    }
  }

  const handleWorkerConfigure = (worker: WorkerData) => {
    setSelectedWorker(worker)
    setWorkerConfigOpen(true)
  }

  const handleWorkerConfigSave = async (data: { name: string; profileId: string; configId: string }) => {
    if (!selectedWorker) return

    // Update worker with all fields at once
    await window.api.workers.update({
      uid: selectedWorker.uid,
      name: data.name,
      profileId: data.profileId,
      configId: data.configId,
    })

    await loadWorkers()
  }

  const handleWorkerConfigClose = () => {
    setWorkerConfigOpen(false)
    setSelectedWorker(null)
  }


  const handleConfigsUpdate = async () => {
    await loadConfigs()
  }


  const containerStyle: React.CSSProperties = {
    height: '100%',
    background: theme.background,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  }

  const headerStyle: React.CSSProperties = {
    padding: `${design.spacing[7]} ${design.spacing[8]} ${design.spacing[6]}`,
    borderBottom: `1px solid ${theme.border}`,
    background: theme.surface,
    flexShrink: 0,
    position: 'relative',
    boxShadow: shadow.sm,
  }

  const headerContentStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
  }

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[3],
  }

  const contentStyle: React.CSSProperties = {
    flex: 1,
    overflow: 'auto',
    padding: design.spacing[8],
  }

  const contentInnerStyle: React.CSSProperties = {
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
  }

  const workersListStyle: React.CSSProperties = {
    marginTop: design.spacing[6],
    animation: `fadeIn ${design.animation.duration.slow} ${design.animation.easing.ease} forwards`,
  }

  const errorStyle: React.CSSProperties = {
    backgroundColor: theme.dangerSubtle,
    color: theme.danger,
    padding: design.spacing[4],
    borderRadius: design.radius.md,
    marginBottom: design.spacing[6],
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.medium,
  }

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: design.spacing[4],
        }}>
          <div style={{
            width: '32px',
            height: '32px',
            border: `3px solid ${theme.borderSubtle}`,
            borderTopColor: theme.primary,
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }} />
          <div style={{
            fontSize: design.typography.fontSize.base,
            color: theme.textSecondary,
            fontWeight: design.typography.fontWeight.medium,
          }}>
            Loading workers...
          </div>
        </div>
      </div>
    )
  }

  const runningWorkers = workers.filter(w => w.running).length
  const totalWorkers = workers.length

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <div style={headerContentStyle}>
          <SegmentedControl
            options={[
              { value: 'workers', label: 'Workers' },
              { value: 'massMessages', label: 'Mass Messages' },
            ]}
            value="workers"
            onChange={(newValue) => {
              if (newValue === 'massMessages') {
                setScreen('massMessages')
              }
            }}
            size="lg"
          />
          <div style={actionsStyle}>
            <Button
              variant="ghost"
              size="md"
              icon={mode === 'dark' ? <SunIcon /> : <MoonIcon />}
              onClick={toggleTheme}
              style={{
                width: '40px',
                padding: 0,
                aspectRatio: '1',
              }}
            />
            <Button
              variant="ghost"
              size="md"
              icon={<SettingsIcon />}
              onClick={() => setSettingsOpen(true)}
              style={{
                width: '40px',
                padding: 0,
                aspectRatio: '1',
              }}
            />
            <Button
              variant="primary"
              size="md"
              icon={<PlusIcon />}
              onClick={handleAddWorker}
            >
              Add Worker
            </Button>
          </div>
        </div>
      </div>

      <div style={contentStyle}>
        <div style={contentInnerStyle}>
          {error && (
            <div style={errorStyle}>
              {error}
            </div>
          )}

          {totalWorkers === 0 ? (
            <div style={{
              animation: `fadeIn ${design.animation.duration.slow} ${design.animation.easing.ease} forwards`,
            }}>
              <EmptyState
                icon={<CpuIcon />}
                title="No Workers Yet"
                description="Create your first worker to start automating conversations. Workers handle chat responses using AI."
                action={{
                  label: 'Add Worker',
                  onClick: handleAddWorker,
                  icon: <PlusIcon />,
                }}
              />
            </div>
          ) : (
            <div style={workersListStyle}>
              {workers.map((worker, index) => (
                <div
                  key={worker.uid}
                  style={{
                    opacity: 0,
                    animation: `fadeIn ${design.animation.duration.normal} ${design.animation.easing.ease} forwards`,
                    animationDelay: `${index * 100}ms`,
                  }}
                >
                  <WorkerListItem
                    worker={worker}
                    configs={configs}
                    onStart={handleWorkerStart}
                    onStop={handleWorkerStop}
                    onConfigure={handleWorkerConfigure}
                    loading={actionLoading}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <WorkerConfigModal
        isOpen={workerConfigOpen}
        onClose={handleWorkerConfigClose}
        worker={selectedWorker}
        configs={configs}
        onSave={handleWorkerConfigSave}
        onDelete={handleWorkerDelete}
        onConfigsUpdate={handleConfigsUpdate}
      />
    </div>
  )
}

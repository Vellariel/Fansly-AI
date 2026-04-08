import React, { useState, useEffect, useRef, useMemo } from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'
import { Modal, ModalBody, ModalFooter, Button, Input, Select } from './index'
import { UserIcon, CpuIcon, CheckCircleIcon } from '../icons'
import { WorkerData, ConfigData } from '../screens/WorkersScreen'

interface WorkerConfigModalProps {
  isOpen: boolean
  onClose: () => void
  worker: WorkerData | null
  configs: ConfigData[]
  onSave: (data: { name: string; profileId: string; configId: string }) => Promise<void>
  onDelete?: (uid: string) => Promise<void>
  onConfigsUpdate: () => void
}

export const WorkerConfigModal: React.FC<WorkerConfigModalProps> = ({
  isOpen,
  onClose,
  worker,
  configs,
  onSave,
  onDelete,
  onConfigsUpdate,
}) => {
  const [name, setName] = useState('')
  const [profileId, setProfileId] = useState('')
  const [configId, setConfigId] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const nameInputRef = useRef<HTMLInputElement>(null)
  
  const { theme } = useTheme()
  const shadow = useShadow()

  // Initialize form when modal opens
  useEffect(() => {
    if (isOpen && worker) {
      setName(worker.name || '')
      setProfileId(worker.profileId || '')
      setConfigId(worker.configId || '')
      setError('')
      setSuccess(false)
      onConfigsUpdate()
    }
  }, [isOpen, worker?.uid]) // Only depend on worker.uid, not the whole worker object

  // Auto-focus for new workers
  useEffect(() => {
    if (isOpen && worker && (!worker.name || worker.name.startsWith('worker_'))) {
      const timer = setTimeout(() => {
        nameInputRef.current?.focus()
      }, 200)
      return () => clearTimeout(timer)
    }
  }, [isOpen, worker?.uid])

  // Memoize form validation to prevent excessive recalculations
  const isFormValid = useMemo(() => {
    return Boolean(
      name.trim() &&
      profileId.trim() &&
      /^[A-Za-z0-9_-]+$/.test(profileId.trim()) &&
      configId
    )
  }, [name, profileId, configId])

  // Memoize config options
  const configOptions = useMemo(() => [
    { value: '', label: 'None (Use header key)', disabled: false },
    ...configs.map(config => ({
      value: config.id,
      label: `${config.name} (${config.model})`,
      disabled: false,
    }))
  ], [configs])

  const handleSave = async () => {
    if (!isFormValid || !worker) return

    setLoading(true)
    setError('')
    
    try {
      await onSave({
        name: name.trim(),
        profileId: profileId.trim(),
        configId,
      })
      
      setSuccess(true)
      setTimeout(() => {
        handleClose()
      }, 1000)
    } catch (err: any) {
      setError(err?.message || 'Failed to save configuration')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      setError('')
      setSuccess(false)
      onClose()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && isFormValid && !loading && !success) {
      e.preventDefault()
      handleSave()
    }
  }

  if (!worker) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Worker"
      size="md"
      closeOnOverlayClick={!loading}
      closeOnEscape={!loading}
    >
      <ModalBody>
        <div style={{ marginBottom: design.spacing[5] }}>
          <Input
            ref={nameInputRef}
            label="Name"
            placeholder="Worker name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading || success}
            icon={<CpuIcon />}
          />
        </div>

        <div style={{ marginBottom: design.spacing[5] }}>
          <Input
            label="Profile ID"
            placeholder="Anty browser profile"
            value={profileId}
            onChange={(e) => setProfileId(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading || success}
            icon={<UserIcon />}
          />
        </div>

        <div style={{ marginBottom: design.spacing[4] }}>
          <Select
            label="AI Config"
            options={configOptions}
            value={configId}
            onChange={(e) => setConfigId(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading || success}
            onFocus={onConfigsUpdate}
          />
        </div>

        {error && (
          <div style={{
            backgroundColor: theme.dangerSubtle,
            color: theme.danger,
            padding: design.spacing[3],
            borderRadius: design.radius.md,
            fontSize: design.typography.fontSize.sm,
            fontWeight: design.typography.fontWeight.medium,
            marginBottom: design.spacing[4],
            border: `1px solid ${theme.danger}40`,
          }}>
            {error}
          </div>
        )}

        {success && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: design.spacing[2],
            color: theme.success,
            fontSize: design.typography.fontSize.sm,
            fontWeight: design.typography.fontWeight.medium,
            backgroundColor: theme.successSubtle,
            padding: `${design.spacing[2]} ${design.spacing[4]}`,
            borderRadius: design.radius.lg,
            border: `1px solid ${theme.success}40`,
            boxShadow: shadow.md,
            zIndex: 1000,
          }}>
            <CheckCircleIcon size={16} />
            Saved
          </div>
        )}
      </ModalBody>

      <ModalFooter>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          width: '100%',
          alignItems: 'center',
        }}>
          <div>
            {onDelete && worker && (
              <Button
                variant="danger"
                onClick={() => onDelete(worker.uid)}
                disabled={loading || success}
              >
                Delete
              </Button>
            )}
          </div>
          <div style={{ display: 'flex', gap: design.spacing[2] }}>
            <Button
              variant="secondary"
              onClick={handleClose}
              disabled={loading || success}
              style={{
                transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleSave}
              loading={loading}
              disabled={success || !isFormValid}
              style={{
                transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
              }}
            >
              {isFormValid ? 'Save' : 'Complete all fields'}
            </Button>
          </div>
        </div>
      </ModalFooter>
    </Modal>
  )
}
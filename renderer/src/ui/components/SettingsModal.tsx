import React, { useState, useEffect } from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'
import { Modal, ModalHeader, ModalBody, ModalFooter, Button, Input } from './index'
import { CheckCircleIcon } from '../icons'

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const [licenseKey, setLicenseKey] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error' | null>(null)
  
  const { theme } = useTheme()

  useEffect(() => {
    if (isOpen) {
      loadCurrentLicense()
    }
  }, [isOpen])

  const loadCurrentLicense = async () => {
    try {
      const currentKey = await window.api.readEnv('LICENSE_KEY')
      setLicenseKey(currentKey || '')
    } catch (err) {
      console.error('Failed to load current license:', err)
    }
  }

  const handleSave = async () => {
    if (!licenseKey.trim()) {
      setMessage('Please enter a license key')
      setMessageType('error')
      return
    }

    setLoading(true)
    setMessage('')
    setMessageType(null)

    try {
      await window.api.activateLicense(licenseKey.trim())
      setMessage('License key saved successfully')
      setMessageType('success')
      
      // Auto-close after success
      setTimeout(() => {
        onClose()
      }, 1500)
    } catch (err: any) {
      setMessage(err?.message || 'Failed to save license key')
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      setMessage('')
      setMessageType(null)
      onClose()
    }
  }


  const messageStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[2],
    padding: design.spacing[3],
    borderRadius: design.radius.md,
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.medium,
    marginTop: design.spacing[3],
    backgroundColor: messageType === 'success' ? theme.successSubtle : theme.dangerSubtle,
    color: messageType === 'success' ? theme.success : theme.danger,
    border: `1px solid ${messageType === 'success' ? theme.success : theme.danger}40`,
    opacity: message ? 1 : 0,
    transform: message ? 'translateY(0)' : 'translateY(-10px)',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
  }

  const infoBoxStyle: React.CSSProperties = {
    backgroundColor: theme.surfaceElevated,
    border: `1px solid ${theme.border}`,
    borderRadius: design.radius.md,
    padding: design.spacing[4],
    marginBottom: design.spacing[6],
  }


  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Settings"
      size="md"
      closeOnOverlayClick={!loading}
      closeOnEscape={!loading}
    >
      <ModalBody>
        <div style={{ marginBottom: design.spacing[5] }}>
          <Input
            label="License Key"
            type="password"
            placeholder="Enter license key"
            value={licenseKey}
            onChange={(e) => setLicenseKey(e.target.value)}
            disabled={loading}
          />

          {message && (
            <div style={messageStyle}>
              {messageType === 'success' && <CheckCircleIcon size={16} />}
              {message}
            </div>
          )}
        </div>

        <div style={infoBoxStyle}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: design.spacing[4],
            fontSize: design.typography.fontSize.sm,
          }}>
            <div>
              <div style={{ color: theme.textMuted, marginBottom: design.spacing[1] }}>
                Version
              </div>
              <div style={{ color: theme.text, fontWeight: design.typography.fontWeight.medium }}>
                0.1.0
              </div>
            </div>
            <div>
              <div style={{ color: theme.textMuted, marginBottom: design.spacing[1] }}>
                Environment
              </div>
              <div style={{ color: theme.text, fontWeight: design.typography.fontWeight.medium }}>
                Production
              </div>
            </div>
          </div>
        </div>
      </ModalBody>

      <ModalFooter>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'flex-end', 
          gap: design.spacing[3] 
        }}>
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            loading={loading}
            disabled={!licenseKey.trim()}
          >
            Save
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  )
}

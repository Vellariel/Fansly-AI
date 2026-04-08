import React, { useState } from 'react'
import { design } from '../design/tokens'
import { useTheme } from '../theme/ThemeContext'
import { Button, Input } from '../components'
import { CheckCircleIcon } from '../icons'

interface LicenseScreenProps {
  onSuccess: () => void
}

export const LicenseScreen: React.FC<LicenseScreenProps> = ({ onSuccess }) => {
  const [licenseKey, setLicenseKey] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const { theme } = useTheme()

  const handleActivate = async () => {
    if (!licenseKey.trim()) {
      setError('Enter your key')
      return
    }

    setLoading(true)
    setError('')
    setSuccess(false)

    try {
      await window.api.activateLicense(licenseKey.trim())
      setSuccess(true)

      setTimeout(() => {
        onSuccess()
      }, 1500)
    } catch (err: any) {
      setError(err?.message || 'Invalid key. Please check and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleActivate()
    }
  }

  const containerStyle: React.CSSProperties = {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: theme.background,
    padding: design.spacing[6],
  }

  const contentStyle: React.CSSProperties = {
    width: '320px',
    opacity: success ? 0 : 1,
    animation: !success ? `fadeIn ${design.animation.duration.slow} ${design.animation.easing.ease} forwards` : undefined,
    animationDelay: !success ? '300ms' : undefined,
    transition: success ? `opacity ${design.animation.duration.slow} ${design.animation.easing.ease}` : undefined,
  }

  const headerStyle: React.CSSProperties = {
    textAlign: 'center',
    marginBottom: design.spacing[8],
  }

  const titleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.xl,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    margin: 0,
    marginBottom: design.spacing[2],
  }

  const subtitleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    color: theme.textSecondary,
    fontWeight: design.typography.fontWeight.regular,
    margin: 0,
  }

  const formStyle: React.CSSProperties = {
    marginBottom: design.spacing[6],
  }

  const footerStyle: React.CSSProperties = {
    textAlign: 'center',
    marginTop: design.spacing[6],
    fontSize: design.typography.fontSize.xs,
    color: theme.textMuted,
    opacity: 0.6,
  }

  const successOverlayStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: theme.surface,
    borderRadius: design.radius.md,
    opacity: success ? 1 : 0,
    pointerEvents: success ? 'auto' : 'none',
    transition: `all ${design.animation.duration.slow} ${design.animation.easing.spring}`,
    transform: success ? 'scale(1)' : 'scale(0.95)',
  }

  const successContentStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[2],
    color: theme.success,
    fontSize: design.typography.fontSize.base,
    fontWeight: design.typography.fontWeight.semibold,
  }

  return (
    <div style={containerStyle}>
      <div style={contentStyle}>
        <div style={headerStyle}>
          <h1 style={titleStyle}>License</h1>
          <p style={subtitleStyle}>Enter your license key</p>
        </div>

        <div style={formStyle}>
          <Input
            type="password"
            placeholder="License key"
            value={licenseKey}
            onChange={(e) => setLicenseKey(e.target.value)}
            onKeyPress={handleKeyPress}
            error={error}
            disabled={loading || success}
            size="md"
            style={{
              fontSize: design.typography.fontSize.base,
              fontWeight: design.typography.fontWeight.regular,
              textAlign: 'left',
              fontFamily: design.typography.fontFamily,
            }}
          />
        </div>

        <div style={{ position: 'relative' }}>
          <Button
            fullWidth
            size="md"
            onClick={handleActivate}
            disabled={!licenseKey.trim() || loading || success}
            loading={loading}
            style={{
              opacity: success ? 0 : 1,
              transition: `opacity ${design.animation.duration.fast} ${design.animation.easing.ease}`,
            }}
          >
            Activate
          </Button>

          <div style={successOverlayStyle}>
            <div style={successContentStyle}>
              <CheckCircleIcon size={20} />
              <span>Activated Successfully</span>
            </div>
          </div>
        </div>

        <div style={footerStyle}>Fansly AI</div>
      </div>
    </div>
  )
}

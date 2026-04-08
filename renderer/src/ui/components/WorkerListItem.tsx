import React from 'react'
import { design } from '../design/tokens'
import { useTheme, useShadow } from '../theme/ThemeContext'
import { Button, Badge } from './index'
import { PlayIcon, StopIcon, SettingsIcon, ActivityIcon, AlertCircleIcon } from '../icons'
import { WorkerData, ConfigData } from '../screens/WorkersScreen'

interface WorkerListItemProps {
  worker: WorkerData
  configs: ConfigData[]
  onStart: (uid: string) => void
  onStop: (uid: string) => void
  onConfigure: (worker: WorkerData) => void
  loading?: boolean
}

export const WorkerListItem: React.FC<WorkerListItemProps> = ({
  worker,
  configs,
  onStart,
  onStop,
  onConfigure,
  loading = false,
}) => {
  const canStart = Boolean(worker.profileId?.trim() && worker.configId?.trim())
  const { theme } = useTheme()
  const shadow = useShadow()
  
  const getStatusBadge = () => {
    if (worker.running) {
      return <Badge variant="success" size="sm">Active</Badge>
    }
    if (worker.stopped) {
      return <Badge variant="warning" size="sm">Stopping</Badge>
    }
    return <Badge variant="default" size="sm">Idle</Badge>
  }

  const getStatusIcon = () => {
    if (worker.running) {
      return (
        <div style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: theme.success,
          animation: 'pulse 2s ease-in-out infinite',
        }} />
      )
    }
    if (worker.stopped) {
      return (
        <div style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: theme.warning,
        }} />
      )
    }
      return (
        <div style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: theme.borderSubtle,
        }} />
      )
  }

  const getConfigName = () => {
    if (!worker.configId) return 'Default'
    const config = configs.find(c => c.id === worker.configId)
    return config ? config.name : 'Unknown'
  }

  const getConfigModel = () => {
    if (!worker.configId) return 'Header key'
    const config = configs.find(c => c.id === worker.configId)
    return config ? config.model : '—'
  }


  const itemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: design.spacing[6],
    padding: `${design.spacing[5]} ${design.spacing[6]}`,
    backgroundColor: theme.surface,
    border: `1px solid ${theme.borderSubtle}`,
    borderRadius: design.radius.xl,
    marginBottom: design.spacing[3],
    minHeight: '88px',
    position: 'relative',
    overflow: 'hidden',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.ease}`,
    cursor: 'pointer',
    boxShadow: shadow.sm,
  }

  const itemHoverStyle: React.CSSProperties = {
    transform: 'translateY(-2px)',
    boxShadow: shadow.lg,
    borderColor: theme.border,
  }

  const activeItemStyle: React.CSSProperties = {
    borderColor: theme.success,
    backgroundColor: theme.successSubtle,
    boxShadow: `0 0 0 1px ${theme.success}40`,
  }

  const statusColumnStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[3],
    minWidth: '100px',
  }

  const mainColumnStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
  }

  const nameStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.lg,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    marginBottom: design.spacing[1],
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }

  const metaRowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[4],
    fontSize: design.typography.fontSize.sm,
    color: theme.textSecondary,
  }

  const configColumnStyle: React.CSSProperties = {
    minWidth: '180px',
    textAlign: 'right',
  }

  const configNameStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.medium,
    color: theme.text,
    marginBottom: design.spacing[1],
  }

  const configModelStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.xs,
    color: theme.textMuted,
    fontFamily: 'Monaco, Menlo, monospace',
  }

  const actionsColumnStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: design.spacing[3],
    minWidth: 'auto',
    justifyContent: 'flex-end',
  }

  const warningStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.xs,
    color: theme.warning,
    fontWeight: design.typography.fontWeight.medium,
    backgroundColor: theme.warningSubtle,
    padding: `${design.spacing[1]} ${design.spacing[2]}`,
    borderRadius: design.radius.sm,
  }

  const errorBoxStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: design.spacing[2],
    marginTop: design.spacing[3],
    padding: design.spacing[3],
    backgroundColor: theme.dangerSubtle,
    border: `1px solid ${theme.danger}40`,
    borderRadius: design.radius.md,
    fontSize: design.typography.fontSize.sm,
    color: theme.danger,
    lineHeight: design.typography.lineHeight.normal,
    maxWidth: '100%',
  }

  const getItemStyle = () => {
    if (worker.running) {
      return { ...itemStyle, ...activeItemStyle }
    }
    if (worker.lastError && !worker.running) {
      return {
        ...itemStyle,
        borderColor: theme.danger,
        backgroundColor: `${theme.dangerSubtle}20`,
      }
    }
    return itemStyle
  }

  return (
    <div 
      style={getItemStyle()}
      onMouseEnter={(e) => {
        if (!worker.running) {
          Object.assign(e.currentTarget.style, itemHoverStyle)
        }
      }}
      onMouseLeave={(e) => {
        if (!worker.running) {
          Object.assign(e.currentTarget.style, itemStyle)
        }
      }}
    >
      {/* Status indicator */}
      <div style={statusColumnStyle}>
        {getStatusIcon()}
        {getStatusBadge()}
      </div>

      {/* Main content */}
      <div style={mainColumnStyle}>
        <div style={nameStyle}>{worker.name}</div>
        <div style={metaRowStyle}>
          {worker.profileId && (
            <span style={{ fontFamily: 'Monaco, Menlo, monospace' }}>
              {worker.profileId}
            </span>
          )}
          {!canStart && !worker.running && !worker.lastError && (
            <span style={warningStyle}>
              Setup required
            </span>
          )}
        </div>
        
        {/* Last Error Display */}
        {worker.lastError && !worker.running && (
          <div style={errorBoxStyle}>
            <AlertCircleIcon size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: design.typography.fontWeight.semibold, marginBottom: design.spacing[1] }}>
                Last Error:
              </div>
              <div style={{ wordBreak: 'break-word' }}>
                {worker.lastError}
              </div>
              {worker.lastErrorAt && (
                <div style={{ 
                  marginTop: design.spacing[1], 
                  fontSize: design.typography.fontSize.xs, 
                  color: theme.textMuted,
                  opacity: 0.8,
                }}>
                  {new Date(worker.lastErrorAt).toLocaleString()}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Configuration info */}
      <div style={configColumnStyle}>
        <div style={configNameStyle}>{getConfigName()}</div>
        <div style={configModelStyle}>{getConfigModel()}</div>
      </div>

      {/* Actions */}
      <div style={actionsColumnStyle}>
        {!worker.running && !worker.stopped && (
          <Button
            variant={canStart ? "primary" : "secondary"}
            size="md"
            icon={<PlayIcon />}
            onClick={(e) => {
              e.stopPropagation()
              onStart(worker.uid)
            }}
            disabled={!canStart || loading}
            style={{ minWidth: '90px' }}
          >
            Start
          </Button>
        )}
        
        {worker.running && (
          <Button
            variant="danger"
            size="md"
            icon={<StopIcon />}
            onClick={(e) => {
              e.stopPropagation()
              onStop(worker.uid)
            }}
            disabled={loading}
            style={{ minWidth: '90px' }}
          >
            Stop
          </Button>
        )}
        
        {worker.stopped && (
          <Button
            variant="secondary"
            size="md"
            disabled
            style={{ minWidth: '90px' }}
          >
            Stopping...
          </Button>
        )}

        <Button
          variant="ghost"
          size="md"
          icon={<SettingsIcon />}
          onClick={(e) => {
            e.stopPropagation()
            onConfigure(worker)
          }}
          disabled={loading}
          style={{ minWidth: '120px' }}
        >
          Configure
        </Button>
      </div>

      {/* Subtle running indicator */}
      {worker.running && (
        <div style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: '4px',
          backgroundColor: theme.success,
          borderRadius: `${design.radius.full} 0 0 ${design.radius.full}`,
        }} />
      )}
    </div>
  )
}
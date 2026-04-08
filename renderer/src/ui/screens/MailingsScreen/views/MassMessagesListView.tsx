/**
 * MassMessagesListView Component
 * Clean, card-based list of all mass message tables
 */

import React, { useState } from 'react'
import { design } from '../../../design/tokens'
import { useTheme, useShadow } from '../../../theme/ThemeContext'
import { Button, Card, CardContent } from '../../../components'
import { PlusIcon, UploadIcon, TrashIcon } from '../../../icons'
import { EmptyState } from '../../../components/EmptyState'
import { LoadingOverlay } from '../components/LoadingOverlay'
import type { MassMessageTableSummary, WorkerOption } from '../types'
import { MESSAGES, UI } from '../constants'

// Format next run timestamp (UTC) to Moscow time display
function formatNextRun(utcTimestamp: string): string {
  try {
    const date = new Date(utcTimestamp)
    // Moscow is UTC+3
    const moscowTime = new Date(date.getTime() + 3 * 3600000)
    
    const pad = (n: number) => String(n).padStart(2, '0')
    const day = pad(moscowTime.getUTCDate())
    const month = pad(moscowTime.getUTCMonth() + 1)
    const year = moscowTime.getUTCFullYear()
    const hours = pad(moscowTime.getUTCHours())
    const minutes = pad(moscowTime.getUTCMinutes())
    
    return `${day}.${month}.${year} ${hours}:${minutes}`
  } catch {
    return '—'
  }
}

interface MassMessagesListViewProps {
  tables: MassMessageTableSummary[]
  workers: WorkerOption[]
  isLoading: boolean
  error?: string | null
  onCreateNew: () => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onImport: () => void
  onNavigateToWorkers: () => void
}

export const MassMessagesListView: React.FC<MassMessagesListViewProps> = ({
  tables,
  workers,
  isLoading,
  error,
  onCreateNew,
  onEdit,
  onDelete,
  onImport,
  onNavigateToWorkers,
}) => {
  const { theme } = useTheme()
  const shadow = useShadow()

  // Get worker name by UID
  const getWorkerName = (uid: string) => {
    const worker = workers.find((w) => w.uid === uid)
    if (!worker) {
      return '⚠️ Unknown Worker'
    }
    return worker.name
  }

  const containerStyle: React.CSSProperties = {
    flex: 1,
    overflow: 'auto',
    padding: design.spacing[8],
    maxWidth: UI.CONTENT_MAX_WIDTH,
    margin: '0 auto',
    width: '100%',
  }

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: design.spacing[6],
  }

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    gap: design.spacing[3],
  }

  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: `repeat(auto-fill, minmax(${UI.CARD_MIN_WIDTH}px, 1fr))`,
    gap: design.spacing[4],
  }

  if (isLoading) {
    return (
      <div style={containerStyle}>
        <LoadingOverlay message="Loading tables..." />
      </div>
    )
  }

  if (error) {
    return (
      <div style={containerStyle}>
        <div
          style={{
            padding: design.spacing[8],
            background: theme.dangerSubtle,
            border: `1px solid ${theme.danger}`,
            borderRadius: design.radius.lg,
            textAlign: 'center',
            maxWidth: 500,
            margin: '0 auto',
          }}
        >
          <div style={{ fontSize: design.typography.fontSize.lg, color: theme.danger, marginBottom: design.spacing[2], fontWeight: design.typography.fontWeight.semibold }}>
            Failed to load tables
          </div>
          <div style={{ fontSize: design.typography.fontSize.base, color: theme.textSecondary, marginBottom: design.spacing[4] }}>
            {error}
          </div>
          <Button
            variant="primary"
            onClick={() => window.location.reload()}
          >
            Reload Application
          </Button>
        </div>
      </div>
    )
  }

  if (tables.length === 0) {
    return (
      <div style={containerStyle} className="animate-fadeIn">
        <div style={headerStyle}>
          <Button
            variant="secondary"
            size="md"
            icon={<UploadIcon />}
            iconPosition="left"
            onClick={onImport}
          >
            Import
          </Button>
        </div>
        
        {workers.length === 0 ? (
          <EmptyState
            title="No Workers Available"
            description="You need to create at least one worker before setting up mass messages. Workers are required to send scheduled messages."
            action={{
              label: 'Go to Workers',
              onClick: onNavigateToWorkers,
              icon: <PlusIcon />,
            }}
          />
        ) : (
          <EmptyState
            title={MESSAGES.NO_TABLES}
            description={MESSAGES.NO_TABLES_DESCRIPTION}
            action={{
              label: 'Create Table',
              onClick: onCreateNew,
              icon: <PlusIcon />,
            }}
          />
        )}
      </div>
    )
  }

  return (
    <div style={containerStyle} className="animate-fadeIn">
      {/* Header */}
      <div style={headerStyle}>
        <div style={actionsStyle}>
          <Button
            variant="secondary"
            size="md"
            icon={<UploadIcon />}
            iconPosition="left"
            onClick={onImport}
          >
            Import
          </Button>
          <Button
            variant="primary"
            size="md"
            icon={<PlusIcon />}
            iconPosition="left"
            onClick={onCreateNew}
          >
            Create Table
          </Button>
        </div>
      </div>

      {/* Grid of table cards */}
      <div style={{ ...gridStyle, paddingBottom: design.spacing[8] }}>
        {tables.map((table) => (
          <TableCard
            key={table.id}
            table={table}
            workerName={getWorkerName(table.workerUid)}
            onEdit={() => onEdit(table.id)}
            onDelete={() => onDelete(table.id)}
          />
        ))}
      </div>
    </div>
  )
}

interface TableCardProps {
  table: MassMessageTableSummary
  workerName: string
  onEdit: () => void
  onDelete: () => void
}

const TableCard: React.FC<TableCardProps> = ({ table, workerName, onEdit, onDelete }) => {
  const { theme } = useTheme()
  const shadow = useShadow()

  const [isHovered, setIsHovered] = useState(false)

  const cardStyle: React.CSSProperties = {
    cursor: 'pointer',
    transition: `all ${design.animation.duration.normal} ${design.animation.easing.spring}`,
    transform: isHovered ? 'translateY(-4px)' : 'translateY(0)',
    boxShadow: isHovered ? shadow.lg : shadow.sm,
    border: isHovered ? `1px solid ${theme.borderFocus}30` : '1px solid transparent',
  }

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: design.spacing[4],
  }

  const nameStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.xl,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
    marginBottom: design.spacing[1],
    wordBreak: 'break-word',
  }

  const getWorkerStyle = (workerName: string): React.CSSProperties => ({
    fontSize: design.typography.fontSize.sm,
    color: workerName.includes('Unknown') ? theme.danger : theme.textSecondary,
    fontWeight: workerName.includes('Unknown') ? design.typography.fontWeight.medium : design.typography.fontWeight.regular,
  })

  const infoRowStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: `${design.spacing[2]} 0`,
    borderTop: `1px solid ${theme.borderSubtle}`,
  }

  const labelStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    color: theme.textSecondary,
  }

  const valueStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.base,
    color: theme.text,
    fontWeight: design.typography.fontWeight.medium,
  }

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    gap: design.spacing[2],
    marginTop: design.spacing[4],
  }

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onEdit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onEdit()
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Edit table ${table.name}`}
    >
      <Card style={cardStyle}>
        <CardContent>
          {/* Header */}
          <div style={headerStyle}>
            <div>
              <div style={nameStyle}>{table.name}</div>
              <div style={getWorkerStyle(workerName)}>Worker: {workerName}</div>
            </div>
          </div>

          {/* Info */}
          <div>
            <div style={infoRowStyle}>
              <span style={labelStyle}>Rules</span>
              <span style={valueStyle}>{table.rulesCount}</span>
            </div>

            <div style={infoRowStyle}>
              <span style={labelStyle}>Next Run</span>
              <span style={valueStyle}>
                {table.nextRun ? formatNextRun(table.nextRun) : '—'}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div
            style={actionsStyle}
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="ghost"
              size="sm"
              icon={<TrashIcon />}
              iconPosition="left"
              onClick={onDelete}
              fullWidth
            >
              Delete
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}


/**
 * RuleCard Component
 * Card-based UI for editing a single mass message rule
 * Clean, spacious, easy to understand
 */

import React from 'react'
import { design } from '../../../design/tokens'
import { useTheme } from '../../../theme/ThemeContext'
import { Card, CardContent, Button, Input, Textarea, Badge } from '../../../components'
import { TrashIcon } from '../../../icons'
import { SchedulePicker } from './SchedulePicker'
import { TimeInput } from './TimeInput'
import { FileNameInput } from './FileNameInput'
import { NextRunBadge } from './NextRunBadge'
import type { MassMessageRule } from '../types'
import { calculateNextRun } from '../utils/dateTime'
import { LIMITS } from '../constants'

interface RuleCardProps {
  rule: MassMessageRule
  index: number
  onChange: (index: number, updates: Partial<MassMessageRule>) => void
  onDelete: (index: number) => void
  disabled?: boolean
  errors?: Record<string, string>
}

export const RuleCard: React.FC<RuleCardProps> = ({
  rule,
  index,
  onChange,
  onDelete,
  disabled,
  errors = {},
}) => {
  const { theme } = useTheme()

  const nextRun = calculateNextRun(rule.schedule, rule.time)

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: design.spacing[4],
  }

  const titleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.lg,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.text,
  }

  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: design.spacing[4],
    marginBottom: design.spacing[4],
  }

  const fullWidthStyle: React.CSSProperties = {
    gridColumn: '1 / -1',
  }

  const sectionTitleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.medium,
    color: theme.textSecondary,
    marginBottom: design.spacing[2],
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  }

  const nextRunContainerStyle: React.CSSProperties = {
    padding: design.spacing[3],
    background: nextRun?.isDue ? theme.primarySubtle : theme.surfaceElevated,
    borderRadius: design.radius.md,
    border: `1px solid ${nextRun?.isDue ? theme.primary : theme.borderSubtle}`,
  }

  return (
    <Card>
      <CardContent>
        {/* Header */}
        <div style={headerStyle}>
          <div style={titleStyle}>Rule #{index + 1}</div>
          <div style={{ display: 'flex', gap: design.spacing[2], alignItems: 'center' }}>
            {nextRun?.isDue && (
              <Badge variant="warning" size="sm">
                Due now
              </Badge>
            )}
            <Button
              variant="ghost"
              size="sm"
              icon={<TrashIcon />}
              iconPosition="left"
              onClick={() => onDelete(index)}
              disabled={disabled}
            >
              Delete
            </Button>
          </div>
        </div>

        {/* Schedule & Time */}
        <div style={gridStyle}>
          <div>
            <div style={sectionTitleStyle}>Schedule</div>
            <SchedulePicker
              value={rule.schedule}
              onChange={(schedule) => onChange(index, { schedule })}
              disabled={disabled}
              error={errors[`rules.${index}.schedule`]}
            />
          </div>

          <div>
            <div style={sectionTitleStyle}>Time (MSK)</div>
            <TimeInput
              value={rule.time}
              onChange={(time) => onChange(index, { time })}
              disabled={disabled}
              error={errors[`rules.${index}.time`]}
            />
          </div>
        </div>

        {/* Next Run Preview */}
        {nextRun && !nextRun.isDue && (
          <div style={{ ...fullWidthStyle, marginBottom: design.spacing[4] }}>
            <div style={sectionTitleStyle}>Next Run</div>
            <div style={nextRunContainerStyle}>
              <NextRunBadge nextRun={nextRun} />
            </div>
          </div>
        )}

        {/* Message Text */}
        <div style={{ ...fullWidthStyle, marginBottom: design.spacing[4] }}>
          <div style={sectionTitleStyle}>Message Text</div>
          <Textarea
            value={rule.text}
            onChange={(e) => onChange(index, { text: e.target.value })}
            placeholder="Message content to send to subscribers"
            maxLength={LIMITS.RULE_TEXT_MAX}
            disabled={disabled}
            error={errors[`rules.${index}.text`]}
            hint={`${rule.text.length}/${LIMITS.RULE_TEXT_MAX}`}
            rows={4}
            resize="vertical"
          />
        </div>

        {/* Album */}
        <div style={{ ...fullWidthStyle, marginBottom: design.spacing[4] }}>
          <div style={sectionTitleStyle}>Album Name</div>
          <Input
            type="text"
            value={rule.album}
            onChange={(e) => onChange(index, { album: e.target.value })}
            placeholder="Album name from vault"
            maxLength={LIMITS.ALBUM_NAME_MAX}
            disabled={disabled}
            error={errors[`rules.${index}.album`]}
            hint={`${rule.album.length}/${LIMITS.ALBUM_NAME_MAX}`}
            size="md"
          />
        </div>

        {/* File Names */}
        <div style={fullWidthStyle}>
          <div style={sectionTitleStyle}>File Names</div>
          <FileNameInput
            fileNames={rule.fileNames}
            onChange={(fileNames) => onChange(index, { fileNames })}
            disabled={disabled}
            error={errors[`rules.${index}.fileNames`]}
          />
        </div>
      </CardContent>
    </Card>
  )
}


/**
 * MassMessagesEditView Component
 * Full-screen editor for a mass message table
 * Clean layout: sidebar (settings) + main area (rules)
 */

import React, { useState, useEffect, useMemo } from 'react'
import { design } from '../../../design/tokens'
import { useTheme, useShadow } from '../../../theme/ThemeContext'
import { useConfirmDialog } from '../../../ConfirmDialogContext'
import { Button, Input, Select, Card, CardContent } from '../../../components'
import {
  CheckCircleIcon,
  DownloadIcon,
  PlusIcon,
  ArrowLeftIcon,
  TrashIcon,
} from '../../../icons'
import { RuleCard } from '../components/RuleCard'
import { EmptyState } from '../../../components/EmptyState'
import { LoadingOverlay } from '../components/LoadingOverlay'
import { Checkbox } from '../components/Checkbox'
import type { EditableMassMessageTable, WorkerOption, MassMessageRule } from '../types'
import { DEFAULTS, LIMITS, TIMEZONES, MESSAGES, UI } from '../constants'
import { massMessageTableSchema } from '../utils/validation'
import { z } from 'zod'

interface MassMessagesEditViewProps {
  initialData: EditableMassMessageTable | null
  workers: WorkerOption[]
  isLoading: boolean
  isSaving: boolean
  onSave: (data: EditableMassMessageTable) => Promise<void>
  onCancel: () => void
  onDelete?: () => void
  onExport?: () => void
  onValidationError?: (message: string) => void
  onChangesStateChange?: (hasChanges: boolean) => void
}

export const MassMessagesEditView: React.FC<MassMessagesEditViewProps> = ({
  initialData,
  workers,
  isLoading,
  isSaving,
  onSave,
  onCancel,
  onDelete,
  onExport,
  onValidationError,
  onChangesStateChange,
}) => {
  const { theme } = useTheme()
  const shadow = useShadow()
  const { confirm } = useConfirmDialog()

  const [formData, setFormData] = useState<EditableMassMessageTable>(
    initialData || { ...DEFAULTS.NEW_TABLE }
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [hasChanges, setHasChanges] = useState(false)

  // Update form when initialData changes
  useEffect(() => {
    if (initialData) {
      setFormData(initialData)
      setHasChanges(false)
      setErrors({}) // Clear errors when loading new data
    }
  }, [initialData])

  // Keyboard shortcut: Ctrl+S to save
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        if (hasChanges && !isSaving && workers.length > 0) {
          // Call validation and save
          try {
            massMessageTableSchema.parse(formData)
            await onSave(formData)
          } catch (err) {
            if (err instanceof z.ZodError) {
              const errorMap: Record<string, string> = {}
              err.errors.forEach((error) => {
                const path = error.path.join('.')
                errorMap[path] = error.message
              })
              setErrors(errorMap)
              onValidationError?.(MESSAGES.VALIDATION_ERROR)
            }
          }
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown as any)
    return () => window.removeEventListener('keydown', handleKeyDown as any)
  }, [hasChanges, isSaving, workers.length, formData, onSave, onValidationError])

  // Validate form and return errors if any
  const validate = (): { valid: boolean; errors: Record<string, string> } => {
    try {
      massMessageTableSchema.parse(formData)
      setErrors({})
      return { valid: true, errors: {} }
    } catch (e) {
      if (e instanceof z.ZodError) {
        const errorMap: Record<string, string> = {}
        e.errors.forEach((err) => {
          const path = err.path.join('.')
          errorMap[path] = err.message
        })
        setErrors(errorMap)
        return { valid: false, errors: errorMap }
      }
      return { valid: false, errors: {} }
    }
  }

  const handleSave = async () => {
    const validation = validate()
    
    if (!validation.valid) {
      // Show validation error toast
      onValidationError?.(MESSAGES.VALIDATION_ERROR)
      return
    }

    try {
      await onSave(formData)
      setHasChanges(false)
      onChangesStateChange?.(false)
    } catch (e) {
      // Error handled by parent
    }
  }

  const handleCancel = async () => {
    if (hasChanges) {
      const confirmed = await confirm({
        title: 'Unsaved Changes',
        message: 'You have unsaved changes that will be lost. Are you sure you want to discard them?',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep Editing',
        variant: 'warning',
      })
      if (!confirmed) return
    }
    onChangesStateChange?.(false)
    onCancel()
  }

  const handleFieldChange = <K extends keyof EditableMassMessageTable>(
    field: K,
    value: EditableMassMessageTable[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setHasChanges(true)
    onChangesStateChange?.(true)
    
    // Clear error for this field
    setErrors((prev) => {
      const newErrors = { ...prev }
      delete newErrors[field as string]
      
      // Clear audience error when includeFollowers or includeLists changes
      if (field === 'includeFollowers' || field === 'includeLists') {
        delete newErrors.audience
      }
      
      return newErrors
    })
  }

  const handleRuleChange = (index: number, updates: Partial<MassMessageRule>) => {
    const newRules = [...formData.rules]
    newRules[index] = { ...newRules[index], ...updates }
    setFormData((prev) => ({ ...prev, rules: newRules }))
    setHasChanges(true)
    onChangesStateChange?.(true)
    
    // Clear errors for this specific rule's updated fields
    const updatedFields = Object.keys(updates)
    setErrors((prev) => {
      const newErrors = { ...prev }
      updatedFields.forEach((field) => {
        delete newErrors[`rules.${index}.${field}`]
      })
      return newErrors
    })
  }

  const handleAddRule = () => {
    const newRule: MassMessageRule = {
      id: undefined as any,
      ...DEFAULTS.NEW_RULE,
    }
    handleFieldChange('rules', [...formData.rules, newRule])
    
    // Scroll to new rule after a short delay
    // Using requestAnimationFrame instead of setTimeout for better performance
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const rulesContainer = document.querySelector('[data-rules-container]')
        if (rulesContainer) {
          rulesContainer.scrollTo({
            top: rulesContainer.scrollHeight,
            behavior: 'smooth',
          })
        }
      })
    })
  }

  const handleDeleteRule = async (index: number) => {
    const confirmed = await confirm({
      title: 'Delete Rule',
      message: 'Are you sure you want to delete this rule? This action cannot be undone.',
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      variant: 'danger',
    })
    if (!confirmed) return

    const newRules = formData.rules.filter((_, i) => i !== index)
    setFormData((prev) => ({ ...prev, rules: newRules }))
    setHasChanges(true)
    
    // Clear all errors related to rules and re-index remaining ones
    setErrors((prev) => {
      const newErrors: Record<string, string> = {}
      Object.keys(prev).forEach((key) => {
        // Keep non-rule errors
        if (!key.startsWith('rules.')) {
          newErrors[key] = prev[key]
          return
        }
        
        // For rule errors, re-index if needed
        const match = key.match(/^rules\.(\d+)\.(.+)$/)
        if (match) {
          const ruleIndex = parseInt(match[1], 10)
          const fieldName = match[2]
          
          // Skip errors for deleted rule
          if (ruleIndex === index) return
          
          // Re-index errors for rules after the deleted one
          if (ruleIndex > index) {
            newErrors[`rules.${ruleIndex - 1}.${fieldName}`] = prev[key]
          } else {
            newErrors[key] = prev[key]
          }
        }
      })
      return newErrors
    })
  }

  const workerOptions = useMemo(
    () => workers.map((w) => ({ value: w.uid, label: w.name })),
    [workers]
  )

  const timezoneOptions = useMemo(
    () => TIMEZONES.map((tz) => ({ value: tz.value, label: tz.label })),
    []
  )

  const isEditMode = !!formData.id
  const hasErrors = Object.keys(errors).length > 0

  // Styles
  const containerStyle: React.CSSProperties = {
    display: 'flex',
    height: '100%',
    overflow: 'hidden',
    background: theme.background,
  }

  const sidebarStyle: React.CSSProperties = {
    width: UI.SIDEBAR_WIDTH,
    flexShrink: 0,
    background: theme.surface,
    borderRight: `1px solid ${theme.border}`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  }

  const mainStyle: React.CSSProperties = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  }

  const toolbarStyle: React.CSSProperties = {
    padding: design.spacing[6],
    borderBottom: `1px solid ${theme.border}`,
    background: theme.surface,
    boxShadow: shadow.sm,
  }

  const toolbarContentStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  }

  const contentStyle: React.CSSProperties = {
    flex: 1,
    overflow: 'auto',
    padding: design.spacing[6],
  }

  const sectionTitleStyle: React.CSSProperties = {
    fontSize: design.typography.fontSize.sm,
    fontWeight: design.typography.fontWeight.semibold,
    color: theme.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: design.spacing[3],
  }

  if (isLoading) {
    return <LoadingOverlay message="Loading table..." />
  }

  return (
    <div style={containerStyle} className="animate-fadeIn">
      {/* Sidebar: Settings Form */}
      <div style={sidebarStyle}>
        {/* Sidebar Header */}
        <div style={{ padding: design.spacing[6], borderBottom: `1px solid ${theme.border}` }}>
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeftIcon />}
            iconPosition="left"
            onClick={handleCancel}
          >
            Back
          </Button>
        </div>

        {/* Sidebar Content */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: design.spacing[6],
            paddingBottom: design.spacing[8],
          }}
        >
          <div style={sectionTitleStyle}>Table Settings</div>

          {workers.length === 0 && (
            <div
              style={{
                padding: design.spacing[4],
                background: theme.dangerSubtle,
                border: `1px solid ${theme.danger}`,
                borderRadius: design.radius.md,
                marginBottom: design.spacing[4],
              }}
            >
              <div style={{ fontSize: design.typography.fontSize.sm, color: theme.danger }}>
                No workers available. Please create a worker first in the Workers section.
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: design.spacing[4] }}>
            {/* Name */}
            <Input
              label="Table Name"
              value={formData.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              placeholder="Campaign name"
              maxLength={LIMITS.TABLE_NAME_MAX}
              error={errors.name}
              hint={`${formData.name.length}/${LIMITS.TABLE_NAME_MAX}`}
              autoFocus={!isEditMode}
            />

            {/* Worker */}
            <Select
              label="Worker"
              value={formData.workerUid}
              options={workerOptions}
              onChange={(e) => handleFieldChange('workerUid', e.currentTarget.value)}
              error={errors.workerUid}
              placeholder="Select a worker"
            />

            {/* Timezone */}
            <Select
              label="Timezone"
              value={formData.timeZone}
              options={timezoneOptions}
              onChange={(e) => handleFieldChange('timeZone', e.currentTarget.value as any)}
              disabled
            />

            {/* Audience Selection - At least one required */}
            {errors.audience && (
              <div
                style={{
                  padding: design.spacing[3],
                  background: theme.dangerSubtle,
                  border: `1px solid ${theme.danger}`,
                  borderRadius: design.radius.md,
                  fontSize: design.typography.fontSize.sm,
                  color: theme.danger,
                }}
              >
                {errors.audience}
              </div>
            )}

            {/* Include Followers */}
            <Checkbox
              checked={formData.includeFollowers}
              onChange={(checked) => handleFieldChange('includeFollowers', checked)}
              label="Include Followers"
            />

            {/* Exclude Offline Users */}
            <Checkbox
              checked={formData.excludeOfflineUsers}
              onChange={(checked) => handleFieldChange('excludeOfflineUsers', checked)}
              label="Exclude Offline Users"
            />

            {/* Auto-delete Mass Messages */}
            <Checkbox
              checked={formData.autoCleanup}
              onChange={(checked) => handleFieldChange('autoCleanup', checked)}
              label="Auto-delete mass messages"
            />

            {/* Include Lists */}
            <Input
              label="Include Lists"
              value={formData.includeLists}
              onChange={(e) => handleFieldChange('includeLists', e.target.value)}
              placeholder="List name to include"
              maxLength={LIMITS.LIST_NAME_MAX}
              error={errors.includeLists}
              hint={`First list name only • ${formData.includeLists.length}/${LIMITS.LIST_NAME_MAX}`}
            />

            {/* Exclude Lists */}
            <Input
              label="Exclude Lists"
              value={formData.excludeLists}
              onChange={(e) => handleFieldChange('excludeLists', e.target.value)}
              placeholder="List name to exclude"
              maxLength={LIMITS.LIST_NAME_MAX}
              error={errors.excludeLists}
              hint={`First list name only • ${formData.excludeLists.length}/${LIMITS.LIST_NAME_MAX}`}
            />

            {/* Media Permissions Preset */}
            <Input
              label="Media Permissions Preset"
              value={formData.permissionsPreset}
              onChange={(e) => handleFieldChange('permissionsPreset', e.target.value)}
              placeholder="Preset name (e.g., Free, Paid, VIP)"
              maxLength={LIMITS.PERMISSIONS_PRESET_MAX}
              error={errors.permissionsPreset}
              hint={`${formData.permissionsPreset.length}/${LIMITS.PERMISSIONS_PRESET_MAX}`}
            />
          </div>
        </div>

        {/* Sidebar Footer: Actions */}
        <div
          style={{
            padding: design.spacing[6],
            borderTop: `1px solid ${theme.border}`,
            background: theme.surfaceElevated,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: design.spacing[3] }}>
            <Button
              variant="primary"
              fullWidth
              icon={<CheckCircleIcon />}
              iconPosition="left"
              onClick={handleSave}
              disabled={!hasChanges || isSaving || workers.length === 0}
              loading={isSaving}
              title={
                workers.length === 0
                  ? 'No workers available'
                  : hasErrors
                  ? 'Please fix validation errors first'
                  : hasChanges
                  ? 'Save changes (Ctrl+S)'
                  : undefined
              }
            >
              {isEditMode ? 'Save Changes' : 'Create Table'}
            </Button>
            
            {hasErrors && (
              <div
                style={{
                  fontSize: design.typography.fontSize.sm,
                  color: theme.danger,
                  textAlign: 'center',
                  padding: `${design.spacing[2]} 0`,
                }}
              >
                {Object.keys(errors).length} validation error{Object.keys(errors).length > 1 ? 's' : ''}
              </div>
            )}

            {isEditMode && onExport && (
              <Button
                variant="secondary"
                fullWidth
                icon={<DownloadIcon />}
                iconPosition="left"
                onClick={onExport}
              >
                Export
              </Button>
            )}

            {isEditMode && onDelete && (
              <Button
                variant="ghost"
                fullWidth
                icon={<TrashIcon />}
                iconPosition="left"
                onClick={onDelete}
              >
                Delete Table
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main: Rules Editor */}
      <div style={mainStyle}>
        {/* Toolbar */}
        <div style={toolbarStyle}>
          <div style={toolbarContentStyle}>
            <div>
              <div
                style={{
                  fontSize: design.typography.fontSize['2xl'],
                  fontWeight: design.typography.fontWeight.bold,
                  color: theme.text,
                  marginBottom: design.spacing[1],
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {isEditMode ? (formData.name || 'Untitled') : 'New Table'}
              </div>
              <div style={{ fontSize: design.typography.fontSize.sm, color: theme.textSecondary }}>
                {formData.rules.length} rule{formData.rules.length !== 1 ? 's' : ''}
              </div>
            </div>

            {formData.rules.length >= LIMITS.MAX_RULES_PER_TABLE ? (
              <span
                style={{
                  fontSize: design.typography.fontSize.sm,
                  color: theme.textMuted,
                  padding: `${design.spacing[2]} ${design.spacing[4]}`,
                }}
                title={`Maximum ${LIMITS.MAX_RULES_PER_TABLE} rules per table`}
              >
                Maximum {LIMITS.MAX_RULES_PER_TABLE} rules reached
              </span>
            ) : (
              <Button
                variant="primary"
                size="md"
                icon={<PlusIcon />}
                iconPosition="left"
                onClick={handleAddRule}
              >
                Add Rule
              </Button>
            )}
          </div>
        </div>

        {/* Rules List */}
        <div style={contentStyle} data-rules-container>
          {formData.rules.length === 0 ? (
            <EmptyState
              title={MESSAGES.NO_RULES}
              description={MESSAGES.NO_RULES_DESCRIPTION}
              action={{
                label: 'Add First Rule',
                onClick: handleAddRule,
                icon: <PlusIcon />,
              }}
            />
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: design.spacing[4],
                paddingBottom: design.spacing[8],
              }}
            >
              {formData.rules.map((rule, index) => (
                <RuleCard
                  key={rule.id || `rule-${index}`}
                  rule={rule}
                  index={index}
                  onChange={handleRuleChange}
                  onDelete={handleDeleteRule}
                  errors={errors}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}


/**
 * FileNameInput Component
 * Input for adding file names with chips display
 */

import React, { useState } from 'react'
import { design } from '../../../design/tokens'
import { useTheme } from '../../../theme/ThemeContext'
import { Input } from '../../../components'
import { LIMITS, PATTERNS } from '../constants'

interface FileNameInputProps {
  fileNames: string[]
  onChange: (fileNames: string[]) => void
  disabled?: boolean
  error?: string
}

export const FileNameInput: React.FC<FileNameInputProps> = ({
  fileNames,
  onChange,
  disabled,
  error,
}) => {
  const { theme } = useTheme()
  const [inputValue, setInputValue] = useState('')
  const [localError, setLocalError] = useState('')

  const handleAdd = () => {
    const trimmed = inputValue.trim()

    if (!trimmed) {
      setLocalError('File name cannot be empty')
      return
    }

    if (fileNames.length >= LIMITS.MAX_FILES_PER_RULE) {
      setLocalError(`Maximum ${LIMITS.MAX_FILES_PER_RULE} files allowed`)
      return
    }

    // Check for duplicates
    if (fileNames.includes(trimmed)) {
      setLocalError('This file name is already added')
      return
    }

    if (PATTERNS.FILE_NAME_INVALID_CHARS.test(trimmed)) {
      setLocalError('File name cannot contain slashes')
      return
    }

    if (trimmed.length > LIMITS.FILE_NAME_MAX) {
      setLocalError(`File name too long (max ${LIMITS.FILE_NAME_MAX} chars)`)
      return
    }

    onChange([...fileNames, trimmed.slice(0, LIMITS.FILE_NAME_MAX)])
    setInputValue('')
    setLocalError('')
  }

  const handleRemove = (index: number) => {
    const newFileNames = fileNames.filter((_, i) => i !== index)
    onChange(newFileNames)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAdd()
    }
  }

  const chipsContainerStyle: React.CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    gap: design.spacing[2],
    marginBottom: fileNames.length > 0 ? design.spacing[2] : 0,
    maxHeight: 120,
    overflowY: 'auto',
  }

  const chipStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: design.spacing[2],
    padding: `${design.spacing[1]} ${design.spacing[3]}`,
    background: theme.surfaceElevated,
    border: `1px solid ${theme.border}`,
    borderRadius: design.radius.full,
    fontSize: design.typography.fontSize.sm,
    color: theme.text,
    maxWidth: '200px',
  }

  const chipTextStyle: React.CSSProperties = {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }

  const removeButtonStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    color: theme.textMuted,
    cursor: 'pointer',
    padding: 0,
    fontSize: design.typography.fontSize.lg,
    lineHeight: 1,
    display: 'flex',
    alignItems: 'center',
    transition: `color ${design.animation.duration.fast} ${design.animation.easing.ease}`,
  }

  return (
    <div>
      {fileNames.length > 0 && (
        <div style={chipsContainerStyle}>
          {fileNames.map((name, index) => (
            <div key={index} style={chipStyle} title={name}>
              <span style={chipTextStyle}>{name}</span>
              <button
                type="button"
                style={removeButtonStyle}
                onClick={() => handleRemove(index)}
                disabled={disabled}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = theme.danger
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = theme.textMuted
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <Input
        type="text"
        value={inputValue}
        onChange={(e) => {
          setInputValue(e.target.value)
          setLocalError('')
        }}
        onKeyDown={handleKeyDown}
        placeholder={
          fileNames.length === 0
            ? 'File name from vault (press Enter to add)'
            : fileNames.length >= LIMITS.MAX_FILES_PER_RULE
            ? `Maximum ${LIMITS.MAX_FILES_PER_RULE} files`
            : 'Add another file (press Enter)'
        }
        disabled={disabled || fileNames.length >= LIMITS.MAX_FILES_PER_RULE}
        error={localError || error}
        hint={!localError && !error ? `${fileNames.length}/${LIMITS.MAX_FILES_PER_RULE} files • Press Enter to add` : undefined}
        size="md"
      />
    </div>
  )
}


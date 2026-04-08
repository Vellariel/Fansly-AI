/**
 * TimeInput Component
 * Enhanced time input with validation and proper 24h format
 */

import React from 'react'
import { Input } from '../../../components'
import { isValidTimeFormat } from '../utils/dateTime'

interface TimeInputProps {
  value: string
  onChange: (value: string) => void
  error?: string
  disabled?: boolean
  placeholder?: string
}

export const TimeInput: React.FC<TimeInputProps> = ({
  value,
  onChange,
  error,
  disabled,
  placeholder = 'HH:MM',
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value)
  }

  // Show validation error if format is invalid
  const validationError = value && !isValidTimeFormat(value) ? 'Invalid time format (HH:MM)' : error

  return (
    <Input
      type="time"
      value={value}
      onChange={handleChange}
      error={validationError}
      disabled={disabled}
      placeholder={placeholder}
      size="md"
    />
  )
}


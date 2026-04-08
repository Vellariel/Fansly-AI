/**
 * SchedulePicker Component
 * Clean picker for Daily/Weekly schedule selection
 */

import React from 'react'
import { Select } from '../../../components'
import type { MassMessageSchedule } from '../types'
import { WEEKDAYS } from '../constants'

interface SchedulePickerProps {
  value: MassMessageSchedule
  onChange: (schedule: MassMessageSchedule) => void
  error?: string
  disabled?: boolean
}

export const SchedulePicker: React.FC<SchedulePickerProps> = ({
  value,
  onChange,
  error,
  disabled,
}) => {

  // Build options: Daily + all weekdays
  const options = [
    { value: 'daily', label: 'Daily' },
    ...WEEKDAYS.map((day) => ({
      value: day.value,
      label: day.label,
    })),
  ]

  const currentValue = value.kind === 'daily' ? 'daily' : value.day

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedValue = e.currentTarget.value

    if (selectedValue === 'daily') {
      onChange({ kind: 'daily' })
    } else {
      onChange({
        kind: 'weekly',
        day: selectedValue as 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday',
      })
    }
  }

  return (
    <Select
      value={currentValue}
      options={options}
      onChange={handleChange}
      error={error}
      disabled={disabled}
      size="md"
    />
  )
}


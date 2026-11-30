'use client'

import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

export function CategoryFilter({ label, value, options, onValueChange, className }: { label: string; value: string; options: {value: string; label: string}[]; onValueChange: (value: string) => void; className?: string }) {
  const id = useId()
  return <RadioGroup aria-label={label} value={value} onValueChange={onValueChange} className={className}>
    {options.map(option => <Label key={option.value} htmlFor={`${id}-${option.value}`} className="min-h-11 cursor-pointer gap-2 font-normal"><RadioGroupItem id={`${id}-${option.value}`} value={option.value}/>{option.label}</Label>)}
  </RadioGroup>
}

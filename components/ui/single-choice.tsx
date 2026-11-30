'use client'

import { useId, type KeyboardEvent } from 'react'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import '@/components/ui/text-tool-layout.css'

export type SingleChoiceOption = { value: string; label: string; disabled?: boolean }

/** An exclusive choice uses radio semantics, including arrow-key selection. */
export function SingleChoice({ label, value, options, onChange }: {
  label: string
  value: string
  options: SingleChoiceOption[]
  onChange: (value: string) => void
}) {
  const id = useId()
  function selectWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']
    if (!keys.includes(event.key)) return
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[role="radio"]') : null
    const enabled = options.filter(option => !option.disabled)
    const index = enabled.findIndex(option => option.value === target?.value)
    if (index < 0 || !enabled.length) return
    const backwards = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 : (index + (backwards ? -1 : 1) + enabled.length) % enabled.length
    // Radix owns focus. Update controlled selection on keydown too: its deferred
    // focus can occur after a quick keyup, which otherwise moves focus without checking.
    if (enabled[next].value !== value) onChange(enabled[next].value)
  }
  return <fieldset className="ui-single-choice">
    <legend id={`${id}-label`}>{label}</legend>
    <RadioGroup value={value} onValueChange={onChange} aria-labelledby={`${id}-label`} onKeyDown={selectWithKeyboard} className="ui-single-choice-options">
      {options.map((option, index) => <Label key={option.value} htmlFor={`${id}-${index}`} className="ui-single-choice-option">
        <RadioGroupItem id={`${id}-${index}`} value={option.value} disabled={option.disabled} />
        <span>{option.label}</span>
      </Label>)}
    </RadioGroup>
  </fieldset>
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { InputHTMLAttributes } from 'react'

function normalize(value: string) {
  return value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
    .replace(/٫/g, '.').replace(/[,٬\s]/g, '')
}
function grouped(value: string) {
  const [whole, fraction] = value.split('.')
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction === undefined ? '' : `.${fraction}`)
}

type MoneyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'value' | 'defaultValue'> & {
  value?: string | number; defaultValue?: string | number | readonly string[]; onValueChange?: (value: string) => void
}

/** The visible field is formatted; only the unformatted hidden value enters FormData. */
export function MoneyInput({ name, value, defaultValue = '', onValueChange, min, max, step = '0.01', disabled, required, onKeyDown, ...props }: MoneyInputProps) {
  const [draft, setDraft] = useState(() => ({ raw: normalize(String(defaultValue)) }))
  const raw = value === undefined ? draft.raw : normalize(String(value))
  const visible = useRef<HTMLInputElement>(null)
  const stored = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)

  useLayoutEffect(() => {
    const input = visible.current
    if (!input) return
    // Retain native min/max/step validation after switching the display to text.
    const probe = document.createElement('input')
    probe.type = 'number'
    if (min !== undefined) probe.min = String(min)
    if (max !== undefined) probe.max = String(max)
    probe.step = String(step)
    probe.value = /\d\.$/.test(raw) ? raw.slice(0, -1) : raw
    const invalid = raw !== '' && (probe.value === '' || !probe.validity.valid)
    input.setCustomValidity(invalid ? (document.documentElement.lang === 'ar' ? 'أدخل مبلغًا صحيحًا ضمن الحدود المسموحة وبالدقة المطلوبة.' : 'Enter a valid amount within the allowed range and precision.') : '')
    if (caret.current !== null && document.activeElement === input) input.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [raw, draft, min, max, step])

  useEffect(() => {
    const form = visible.current?.form
    const reset = () => { if (value === undefined) setDraft({ raw: normalize(String(defaultValue)) }) }
    form?.addEventListener('reset', reset)
    return () => form?.removeEventListener('reset', reset)
  }, [defaultValue, value])

  return <>
    <input {...props} ref={visible} type="text" inputMode="decimal" dir="ltr" data-money-input={name || ''} value={grouped(raw)} disabled={disabled} required={required}
      onKeyDown={event => {
        onKeyDown?.(event)
        if (event.defaultPrevented) return
        const input = event.currentTarget
        const position = input.selectionStart ?? 0
        if (position !== input.selectionEnd) return
        // Removing a separator also removes the adjacent digit, so deletion never gets stuck.
        if (event.key === 'Backspace' && input.value[position - 1] === ',') input.setSelectionRange(position - 2, position)
        if (event.key === 'Delete' && input.value[position] === ',') input.setSelectionRange(position, position + 2)
      }}
      onChange={event => {
        const input = event.currentTarget
        const position = input.selectionStart ?? input.value.length
        const next = normalize(input.value)
        const accepted = /^\d*(\.\d*)?$/.test(next)
        const nextRaw = accepted ? next : raw
        const significant = normalize(input.value.slice(0, position)).length
        const formatted = grouped(nextRaw)
        let cursor = 0, count = 0
        while (cursor < formatted.length && count < significant) { if (formatted[cursor] !== ',') count++; cursor++ }
        caret.current = cursor
        input.value = formatted
        // Update synchronously before a parent form reads FormData in its change handler.
        if (stored.current) stored.current.value = nextRaw
        setDraft({ raw: nextRaw })
        if (accepted) onValueChange?.(nextRaw)
      }}/>
    {name && <input ref={stored} type="hidden" name={name} value={raw} disabled={disabled}/>}
  </>
}

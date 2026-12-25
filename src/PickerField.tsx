import { useState } from 'react'
import { Field, Icon, tr } from './ui'
import type { Lang } from './ui'

export function PickerField({ lang, ar, en, name, value, options, placeholder, onChange, required = true }: {
  lang: Lang; ar: string; en: string; name: string; value: string
  options: { value: string; label: string }[]; placeholder: string; onChange: (value: string) => void; required?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = options.find(option => option.value === value)
  const displayValue = selected?.label || value || placeholder
  const filteredOptions = options.filter(option => option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  return <Field label={`${tr(lang, ar, en)}${required ? ' *' : ''}`}>
    <div className={`picker${open ? ' is-open' : ''}`}>
      <input type="hidden" name={name} value={value} required={required} />
      <button type="button" className="picker-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)}>
        <span className={selected || value ? '' : 'picker-placeholder'}>{displayValue}</span><span className="picker-actions">{(selected || value) && <span className="picker-clear" role="button" aria-label={tr(lang, 'مسح الاختيار', 'Clear selection')} onClick={event => { event.stopPropagation(); onChange(''); setOpen(false) }}><Icon name="close" size={14}/></span>}<Icon name="chevron" size={17}/></span>
      </button>
      {open && <div className="picker-menu" role="listbox">
        {options.length > 6 && <input className="picker-search" value={query} onChange={event => setQuery(event.target.value)} placeholder={tr(lang, 'ابحث عن موديل...', 'Search models...')} aria-label={tr(lang, 'البحث في الموديلات', 'Search models')} />}
        {query.trim() && !options.some(option => option.value.toLocaleLowerCase() === query.trim().toLocaleLowerCase()) && <button type="button" role="option" aria-selected="false" className="picker-custom" onMouseDown={event => event.preventDefault()} onClick={() => { const customValue = query.trim(); onChange(customValue); setQuery(''); setOpen(false) }}><span>{tr(lang, 'استخدام هذا الموديل', 'Use this model')}</span><strong>{query.trim()}</strong></button>}
        {filteredOptions.length ? filteredOptions.map(option => <button type="button" role="option" aria-selected={option.value === value} className={option.value === value ? 'selected' : ''} key={option.value} onClick={() => { onChange(option.value); setQuery(''); setOpen(false) }}>{option.label}<span>{option.value === value ? '✓' : ''}</span></button>) : !query.trim() && <span className="picker-empty">{tr(lang, 'لا توجد موديلات مطابقة', 'No matching models')}</span>}
      </div>}
    </div>
  </Field>
}

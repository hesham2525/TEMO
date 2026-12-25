import { movementEvents } from './financial-events'
import { fieldLabel, tr } from './ui'
import type { Lang, Row } from './ui'

function amount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function MovementBreakdown({ data, lang, compact = false, onSelect }: { data: Row; lang: Lang; compact?: boolean; onSelect?: (key: string) => void }) {
  const rows = movementEvents.map(({ key, direction }) => [key, direction] as const).filter(([key]) => !compact || (amount(data[key]) ?? 0) !== 0)
  return <dl className="metric-list movement-list">
    {[...rows, ['netRecordedMovement', 1] as const].map(([key, direction]) => {
      const raw = amount(data[key])
      // Components are positive API amounts. Only their presentation gets a direction.
      // The total is always the backend value, never a sum of the displayed rows.
      const value = key === 'netRecordedMovement' ? raw : (raw ?? 0) * direction
      const tone = value === null || value === 0 ? '' : value < 0 ? 'movement-outgoing' : 'movement-incoming'
      return <div key={key} className={key === 'netRecordedMovement' ? 'movement-total' : undefined}>
        <dt>{onSelect ? <button type="button" className="movement-link" onClick={() => onSelect(key)} aria-label={`${tr(lang, 'عرض معاملات', 'View transactions for')} ${fieldLabel(key, lang)}`}>{fieldLabel(key, lang)} <span aria-hidden="true">↗</span></button> : fieldLabel(key, lang)}</dt>
        <dd className={`numeric ${tone}`}>
          {value === null ? '—' : <bdi dir="ltr">{value < 0 ? '−' : value > 0 ? '+' : ''}{new Intl.NumberFormat('en-EG', { maximumFractionDigits: 2 }).format(Math.abs(value))} <bdi dir={lang === 'ar' ? 'rtl' : 'ltr'}>{tr(lang, 'ج.م.', 'EGP')}</bdi></bdi>}
        </dd>
      </div>
    })}
  </dl>
}

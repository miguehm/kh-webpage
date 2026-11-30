import { describe, expect, it } from 'vitest'
import { formatDateTime, formatDueDate, formatRelative } from './dates'

describe('locale-aware dates', () => {
  const labels = { today: 'Today', tomorrow: 'Tomorrow', yesterday: 'Yesterday' }

  it('translates due-date shortcuts and uses the locale for dates', () => {
    expect(formatDueDate('2026-11-30', 'en-US', labels, '2026-11-30')).toBe('Today')
    expect(formatDueDate('2026-12-01', 'en-US', labels, '2026-11-30')).toBe('Tomorrow')
    expect(formatDueDate('2026-11-29', 'en-US', labels, '2026-11-30')).toBe('Yesterday')
    expect(formatDueDate('2026-12-05', 'en-US', labels, '2026-11-30')).toMatch(/Dec/)
    expect(formatDueDate('2026-12-05', 'es-MX', { today: 'Hoy', tomorrow: 'Mañana', yesterday: 'Ayer' }, '2026-11-30')).toMatch(/dic/)
  })

  it('formats timestamps per locale', () => {
    expect(formatDateTime('2026-11-30T12:00:00Z', 'en-US')).toMatch(/Nov/)
    expect(formatDateTime('2026-11-30T12:00:00Z', 'es-MX')).toMatch(/nov/)
  })

  it('uses relative time formatting', () => {
    const now = Date.now()
    expect(formatRelative(new Date(now - 2 * 60_000).toISOString(), 'en-US')).toContain('minute')
    expect(formatRelative(new Date(now - 2 * 60_000).toISOString(), 'es-MX')).toContain('minuto')
  })
})

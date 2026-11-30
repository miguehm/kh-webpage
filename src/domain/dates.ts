export const DUE_DATE_LAYOUT = 'YYYY-MM-DD'

export interface DueDateLabels {
  today: string
  tomorrow: string
  yesterday: string
}

const DEFAULT_LABELS: DueDateLabels = {
  today: 'Today',
  tomorrow: 'Tomorrow',
  yesterday: 'Yesterday',
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function todayISO(timeZone = deviceTimeZone()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export function addDaysISO(date: string, days: number): string {
  const parsed = new Date(`${date}T12:00:00Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

export function isOverdue(due: string | null | undefined, today = todayISO()): boolean {
  return Boolean(due && due < today)
}

export function isDueSoon(
  due: string | null | undefined,
  today = todayISO(),
  days = 3,
): boolean {
  if (!due) return false
  return due >= today && due <= addDaysISO(today, days)
}

export function formatDueDate(
  due: string | null | undefined,
  locale = 'en-US',
  labels: DueDateLabels = DEFAULT_LABELS,
  today = todayISO(),
): string {
  if (!due) return ''
  if (due === today) return labels.today
  if (due === addDaysISO(today, 1)) return labels.tomorrow
  if (due === addDaysISO(today, -1)) return labels.yesterday
  const [year, month, day] = due.split('-').map(Number)
  if (!year || !month || !day) return due
  const date = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date)
}

export function formatDateTime(
  iso: string | null | undefined,
  locale = 'en-US',
): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatRelative(
  iso: string | null | undefined,
  locale = 'en-US',
): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diff = date.getTime() - Date.now()
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const seconds = Math.round(diff / 1000)
  if (Math.abs(seconds) < 60) return formatter.format(seconds, 'second')
  const minutes = Math.round(diff / 60_000)
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute')
  const hours = Math.round(diff / 3_600_000)
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour')
  const days = Math.round(diff / 86_400_000)
  return formatter.format(days, 'day')
}

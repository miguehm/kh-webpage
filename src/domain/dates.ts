export const DUE_DATE_LAYOUT = 'YYYY-MM-DD'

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

export function formatDueDate(due: string | null | undefined, today = todayISO()): string {
  if (!due) return ''
  if (due === today) return 'Hoy'
  if (due === addDaysISO(today, 1)) return 'Mañana'
  if (due === addDaysISO(today, -1)) return 'Ayer'
  const [year, month, day] = due.split('-').map(Number)
  if (!year || !month || !day) return due
  const date = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(date)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return 'nunca'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'nunca'
  const diff = Date.now() - date.getTime()
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'ahora'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return `hace ${days} d`
}

const mxnFormatters = new Map<string, Intl.NumberFormat>()
const quantityFormatters = new Map<string, Intl.NumberFormat>()

function mxnFormatter(locale: string): Intl.NumberFormat {
  const existing = mxnFormatters.get(locale)
  if (existing) return existing
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  mxnFormatters.set(locale, formatter)
  return formatter
}

function quantityFormatter(locale: string): Intl.NumberFormat {
  const existing = quantityFormatters.get(locale)
  if (existing) return existing
  const formatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 3,
  })
  quantityFormatters.set(locale, formatter)
  return formatter
}

export function formatMXN(
  minor: number | null | undefined,
  locale = 'en-US',
): string {
  if (minor == null || !Number.isFinite(minor)) return '—'
  return mxnFormatter(locale).format(minor / 100)
}

export function formatMinorShort(
  minor: number | null | undefined,
  locale = 'en-US',
): string {
  if (minor == null || !Number.isFinite(minor)) return '—'
  return `$${quantityFormatter(locale).format(minor / 100)}`
}

export function formatQuantity(
  quantity: number | null | undefined,
  locale = 'en-US',
): string {
  if (quantity == null || !Number.isFinite(quantity)) return ''
  return quantityFormatter(locale).format(quantity)
}

/**
 * Accepts strings like "12.50", "12,50", "$1,234.50" or "1.234,50" and
 * returns integer centavos. Returns null when the value is not a valid amount.
 */
export function parseMXNToMinor(input: string): number | null {
  let raw = input.trim()
  if (!raw) return null
  raw = raw.replace(/\s/g, '').replace(/[^\d.,-]/g, '')
  if (!raw || raw === '-' || raw === '.' || raw === ',') return null

  const lastComma = raw.lastIndexOf(',')
  const lastDot = raw.lastIndexOf('.')

  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      raw = raw.replace(/\./g, '').replace(',', '.')
    } else {
      raw = raw.replace(/,/g, '')
    }
  } else if (lastComma >= 0) {
    const digitsAfter = raw.length - lastComma - 1
    if (digitsAfter > 0 && digitsAfter <= 2) {
      raw = raw.replace(/,/g, '.')
    } else {
      raw = raw.replace(/,/g, '')
    }
  }

  const value = Number(raw)
  if (!Number.isFinite(value) || value < 0) return null
  const minor = Math.round(value * 100)
  if (minor > 100_000_000) return null
  return minor
}

export function minorToInput(minor: number | null | undefined): string {
  if (minor == null || !Number.isFinite(minor)) return ''
  return (minor / 100).toFixed(2)
}

export function parseQuantityInput(input: string): number | null {
  let raw = input.trim().replace(/\s/g, '')
  if (!raw) return null
  if (raw.includes(',') && raw.includes('.')) {
    raw = raw.lastIndexOf(',') > raw.lastIndexOf('.')
      ? raw.replace(/\./g, '').replace(',', '.')
      : raw.replace(/,/g, '')
  } else if (raw.includes(',')) {
    raw = raw.replace(',', '.')
  }
  const value = Number(raw)
  if (!Number.isFinite(value)) return null
  if (value < 0.001 || value > 9999) return null
  return Math.round(value * 1000) / 1000
}

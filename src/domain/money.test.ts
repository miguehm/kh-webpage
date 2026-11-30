import { describe, expect, it } from 'vitest'
import {
  formatMXN,
  formatQuantity,
  parseMXNToMinor,
  parseQuantityInput,
} from './money'

describe('money', () => {
  it('formats centavos as MXN', () => {
    expect(formatMXN(12345, 'en-US')).toContain('MX$')
    expect(formatMXN(12345, 'en-US')).toContain('123.45')
    expect(formatMXN(12345, 'es-MX')).not.toContain('MX$')
    expect(formatMXN(0)).toContain('0.00')
    expect(formatMXN(null)).toBe('—')
  })

  it('parses common MXN inputs', () => {
    expect(parseMXNToMinor('12.50')).toBe(1250)
    expect(parseMXNToMinor('12,50')).toBe(1250)
    expect(parseMXNToMinor('$1,234.50')).toBe(123450)
    expect(parseMXNToMinor('1.234,50')).toBe(123450)
    expect(parseMXNToMinor('0')).toBe(0)
  })

  it('rejects invalid amounts', () => {
    expect(parseMXNToMinor('')).toBeNull()
    expect(parseMXNToMinor('abc')).toBeNull()
    expect(parseMXNToMinor('-1')).toBeNull()
    expect(parseMXNToMinor('9999999')).toBeNull()
  })

  it('parses quantities with dot or comma', () => {
    expect(parseQuantityInput('1,5')).toBe(1.5)
    expect(parseQuantityInput('2')).toBe(2)
    expect(parseQuantityInput('0')).toBeNull()
    expect(parseQuantityInput('10000')).toBeNull()
    expect(formatQuantity(2.5)).toBe('2.5')
  })
})

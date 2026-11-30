import { describe, expect, it } from 'vitest'
import en from './locales/en'
import es from './locales/es'

function flatten(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value).flatMap(([key, child]) =>
    flatten(child, prefix ? `${prefix}.${key}` : key),
  )
}

describe('translations', () => {
  it('keeps English and Spanish key sets in sync', () => {
    expect(flatten(es).sort()).toEqual(flatten(en).sort())
  })
})

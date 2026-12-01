import { describe, expect, it } from 'vitest'
import {
  mergeTags,
  normalizeTags,
  parseTagInput,
  parseTagsFromText,
  tagInputOverflows,
  toggleTag,
} from './tags'

describe('tags', () => {
  it('extracts hashtags and removes them from the title', () => {
    expect(parseTagsFromText('Comprar leche #Casa #urgente')).toEqual({
      title: 'Comprar leche',
      tags: ['casa', 'urgente'],
    })
  })

  it('only treats a hashtag at a word boundary as a tag', () => {
    expect(parseTagsFromText('C# no es tag')).toEqual({
      title: 'C# no es tag',
      tags: [],
    })
  })

  it('deduplicates and canonicalizes tags', () => {
    expect(normalizeTags(['Casa', 'casa', '  URGENTE ', 'café'])).toEqual([
      'casa',
      'urgente',
    ])
  })

  it('merges and toggles tags', () => {
    expect(mergeTags(['casa'], ['urgente', 'casa'])).toEqual(['casa', 'urgente'])
    expect(toggleTag(['casa'], 'casa')).toEqual([])
    expect(toggleTag(['casa'], 'urgente')).toEqual(['casa', 'urgente'])
  })

  it('parses the editor tag field and reports overflow', () => {
    expect(parseTagInput('#Casa, urgente  casa')).toEqual(['casa', 'urgente'])
    const eleven = Array.from({ length: 11 }, (_, index) => `t${index}`).join(', ')
    expect(parseTagInput(eleven)).toHaveLength(10)
    expect(tagInputOverflows(eleven)).toBe(true)
    expect(tagInputOverflows('a, b, a')).toBe(false)
  })
})

export const MAX_TAGS = 10
export const MAX_TAG_LENGTH = 32
export const TAG_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/

const TAG_DELIMITERS = ".,;:!?)]}\"'"

export const PRESET_TAGS = [
  'frescos',
  'lacteos',
  'carne',
  'despensa',
  'bebidas',
  'limpieza',
  'higiene',
  'congelados',
  'otros',
] as const

export function isValidTag(tag: string): boolean {
  return tag.length <= MAX_TAG_LENGTH && TAG_PATTERN.test(tag)
}

export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase()
}

export function normalizeTags(values: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of values) {
    const tag = normalizeTag(raw)
    if (!tag || !isValidTag(tag) || seen.has(tag)) continue
    seen.add(tag)
    out.push(tag)
    if (out.length >= MAX_TAGS) break
  }
  return out
}

function isTagChar(char: string): boolean {
  return /[a-zA-Z0-9_-]/.test(char)
}

function isBoundary(char: string | undefined): boolean {
  if (!char) return true
  return /\s/.test(char) || TAG_DELIMITERS.includes(char)
}

/** Mirrors the server's hashtag extraction so optimistic rows match the API. */
export function parseTagsFromText(text: string): { title: string; tags: string[] } {
  const chars = Array.from(text)
  const out: string[] = []
  const tags: string[] = []
  for (let index = 0; index < chars.length; ) {
    const char = chars[index]
    if (char === '#' && (index === 0 || /\s/.test(chars[index - 1]))) {
      let end = index + 1
      while (end < chars.length && end - (index + 1) < MAX_TAG_LENGTH && isTagChar(chars[end])) {
        end += 1
      }
      if (end > index + 1 && isBoundary(chars[end])) {
        tags.push(normalizeTag(chars.slice(index + 1, end).join('')))
        index = end
        continue
      }
    }
    out.push(char)
    index += 1
  }

  const title = out
    .join('')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
    .replace(/^[\s.,;:]+|[\s.,;:]+$/g, '')

  return { title, tags: normalizeTags(tags) }
}

export function mergeTags(existing: string[], extra: string[]): string[] {
  return normalizeTags([...existing, ...extra])
}

export function toggleTag(tags: string[], tag: string): string[] {
  const normalized = normalizeTag(tag)
  return tags.includes(normalized)
    ? tags.filter((value) => value !== normalized)
    : normalizeTags([...tags, normalized])
}

export function primaryTag(tags: string[]): string {
  return tags[0] ?? ''
}

function splitTagInput(input: string): string[] {
  return input
    .split(/[,\s]+/)
    .map((tag) => tag.replace(/^#/, '').trim())
    .filter(Boolean)
}

/** Parses the comma/space separated tag field of the editors. */
export function parseTagInput(input: string): string[] {
  return normalizeTags(splitTagInput(input))
}

/** True when the field holds more valid tags than `MAX_TAGS` (extras are dropped). */
export function tagInputOverflows(input: string): boolean {
  const valid = new Set(splitTagInput(input).map(normalizeTag).filter(isValidTag))
  return valid.size > MAX_TAGS
}

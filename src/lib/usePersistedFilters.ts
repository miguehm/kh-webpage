import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { UNTAGGED_TAG, type TagFilter } from '../domain/selectors'

export interface PersistedFilters<S extends string> {
  status: S
  tag: TagFilter
}

function readFilters<S extends string>(
  key: string,
  statuses: readonly S[],
  defaultStatus: S,
): PersistedFilters<S> {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return { status: defaultStatus, tag: null }
    const parsed = JSON.parse(raw) as Partial<PersistedFilters<S>>
    const status = statuses.includes(parsed.status as S) ? (parsed.status as S) : defaultStatus
    const rawTag = parsed.tag
    const tag: TagFilter =
      rawTag === UNTAGGED_TAG || typeof rawTag === 'string' || rawTag === null
        ? rawTag
        : null
    return { status, tag: tag === '' ? null : tag }
  } catch {
    return { status: defaultStatus, tag: null }
  }
}

export function usePersistedFilters<S extends string>(
  key: string,
  statuses: readonly S[],
  defaultStatus: S,
): [PersistedFilters<S>, Dispatch<SetStateAction<PersistedFilters<S>>>] {
  const [filters, setFilters] = useState<PersistedFilters<S>>(() =>
    readFilters(key, statuses, defaultStatus),
  )

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(filters))
    } catch {
      // Filters stay in memory if storage is unavailable.
    }
  }, [key, filters])

  return [filters, setFilters]
}

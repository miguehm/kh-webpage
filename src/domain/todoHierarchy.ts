import { normalizeTags } from './tags'
import type { Todo } from './types'

export const MAX_SUBTASKS = 100
export const MAX_SUBTASK_TAGS = 10

export interface ChildCounts {
  total: number
  open: number
  done: number
}

export function isRoot(todo: Todo): boolean {
  return todo.parent_id == null
}

export function childrenOf<T extends Todo>(todos: T[], parentId: string): T[] {
  return todos.filter((todo) => todo.parent_id === parentId)
}

export function siblingsOf<T extends Todo>(todos: T[], todo: T): T[] {
  return todos.filter((candidate) => (candidate.parent_id ?? null) === (todo.parent_id ?? null))
}

export function sortByPosition<T extends Todo>(todos: T[]): T[] {
  return [...todos].sort((a, b) => {
    const pa = a.position ?? 0
    const pb = b.position ?? 0
    if (pa !== pb) return pa - pb
    const ca = a.created_at ?? ''
    const cb = b.created_at ?? ''
    if (ca !== cb) return ca < cb ? -1 : 1
    return a.id.localeCompare(b.id)
  })
}

export function childrenCounts<T extends Todo>(todos: T[], parentId: string): ChildCounts {
  const counts: ChildCounts = { total: 0, open: 0, done: 0 }
  for (const todo of todos) {
    if (todo.parent_id !== parentId) continue
    counts.total += 1
    if (todo.done) counts.done += 1
    else counts.open += 1
  }
  return counts
}

/**
 * Progress for a row. Local children win because they include optimistic
 * toggles, creates and deletes. The server counters are only a fallback when
 * the local cache does not have the children yet (partial pull).
 */
export function progressFor(todo: Todo, todos: Todo[]): ChildCounts {
  const local = childrenCounts(todos, todo.id)
  const serverTotal = todo.children_total ?? 0
  if (local.total === 0 && serverTotal > 0) {
    return {
      total: serverTotal,
      open: todo.children_open ?? 0,
      done: todo.children_done ?? 0,
    }
  }
  return local
}

/**
 * Index in the full sibling group where the server should insert a task to
 * move it one visible step. The server removes the task and inserts at
 * `position` among the remaining siblings, so the neighbor's full index is
 * the correct destination for both directions.
 */
export function visibleMoveTarget<T extends Todo>(
  visible: T[],
  fullSiblings: T[],
  id: string,
  delta: -1 | 1,
): number | null {
  const index = visible.findIndex((todo) => todo.id === id)
  if (index < 0) return null
  const neighbor = visible[index + delta]
  if (!neighbor) return null
  const target = fullSiblings.findIndex((todo) => todo.id === neighbor.id)
  return target < 0 ? null : target
}

export function parentCandidates<T extends Todo>(todos: T[], task: T): T[] {
  const currentParent = task.parent_id ?? null
  return sortByPosition(
    todos.filter((candidate) => {
      if (candidate.parent_id != null) return false
      if (candidate.id === task.id) return false
      if (candidate.id === currentParent) return false
      const total = Math.max(
        childrenCounts(todos, candidate.id).total,
        candidate.children_total ?? 0,
      )
      return total < MAX_SUBTASKS
    }),
  )
}

/**
 * Tags for a new subtask: a creation-time copy of the parent's tags first,
 * then the active filter tag if it still fits. The editor keeps them
 * editable; the backend never infers tags from the parent.
 */
export function subtaskTagsForCreate(
  parent: Todo | null | undefined,
  activeTag?: string | null,
): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const candidates = [...(parent?.tags ?? []), ...(activeTag ? [activeTag] : [])]
  for (const candidate of candidates) {
    const normalized = normalizeTags([candidate])[0]
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    out.push(normalized)
    if (out.length >= MAX_SUBTASK_TAGS) break
  }
  return out
}

export function canDeleteTodo(todos: Todo[], id: string): boolean {
  return childrenCounts(todos, id).total === 0
}

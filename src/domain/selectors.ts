import { isDueSoon, isOverdue, todayISO } from './dates'
import type {
  Counts,
  ShoppingCounts,
  ShoppingItem,
  ShoppingTagCount,
  ShoppingTotals,
  Todo,
} from './types'
import { normalizeTags, primaryTag } from './tags'
import { sortByPosition } from './todoHierarchy'

export const UNTAGGED_TAG = '__untagged'
export type TagFilter = string | null | typeof UNTAGGED_TAG

export interface TodoViewFilter {
  status: 'open' | 'done' | 'all' | 'due_soon' | 'overdue'
  tag?: TagFilter
  query?: string
  dueDays?: number
  /**
   * `undefined`/`null` lists top-level tasks. A task id lists its direct
   * children. The main TODO'S page never shows a child as a root.
   */
  parentId?: string | null
}

export interface ShoppingViewFilter {
  status: 'open' | 'purchased' | 'all' | 'due_soon' | 'overdue'
  tag?: TagFilter
  query?: string
  dueDays?: number
}

export function matchesTagFilter(tags: string[], tag: TagFilter | undefined): boolean {
  if (!tag) return true
  if (tag === UNTAGGED_TAG) return tags.length === 0
  return tags.includes(tag)
}

/** Tags to prefill when creating an item under the active tag filter. */
export function defaultTagsForFilter(filter: TagFilter | undefined): string[] {
  if (!filter || filter === UNTAGGED_TAG) return []
  return normalizeTags([filter])
}

function matchesQuery(text: string, query?: string): boolean {
  if (!query?.trim()) return true
  return text.toLowerCase().includes(query.trim().toLowerCase())
}

export function computeTodoCounts(
  todos: Todo[],
  options: { today?: string; dueDays?: number } = {},
): Counts {
  const today = options.today ?? todayISO()
  const dueDays = options.dueDays ?? 3
  const counts: Counts = {
    open: 0,
    done: 0,
    total: todos.length,
    due_soon: 0,
    overdue: 0,
  }
  for (const todo of todos) {
    if (todo.done) {
      counts.done += 1
      continue
    }
    counts.open += 1
    if (isOverdue(todo.due_date, today)) counts.overdue += 1
    else if (isDueSoon(todo.due_date, today, dueDays)) counts.due_soon += 1
  }
  return counts
}

export function filterTodos<T extends Todo>(todos: T[], filter: TodoViewFilter): T[] {
  const today = todayISO()
  const dueDays = filter.dueDays ?? 3
  const query = filter.query
  const parentId = filter.parentId ?? null
  return todos.filter((todo) => {
    if ((todo.parent_id ?? null) !== parentId) return false
    if (!matchesTagFilter(todo.tags, filter.tag)) return false
    if (!matchesQuery(`${todo.title} ${todo.details ?? ''}`, query)) return false
    switch (filter.status) {
      case 'done':
        return todo.done
      case 'all':
        return true
      case 'due_soon':
        return !todo.done && isDueSoon(todo.due_date, today, dueDays)
      case 'overdue':
        return !todo.done && isOverdue(todo.due_date, today)
      case 'open':
      default:
        return !todo.done
    }
  })
}

export function computeTodoFilterCounts(
  todos: Todo[],
  filter: Pick<TodoViewFilter, 'tag' | 'query' | 'dueDays' | 'parentId'>,
  options: { today?: string; dueDays?: number } = {},
): Counts {
  const base = filterTodos(todos, { status: 'all', ...filter })
  return computeTodoCounts(base, {
    today: options.today,
    dueDays: options.dueDays ?? filter.dueDays,
  })
}

function sortByDue<T extends Todo>(todos: T[]): T[] {
  return [...todos].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    if (!a.done) {
      const aDue = a.due_date ?? '9999-99-99'
      const bDue = b.due_date ?? '9999-99-99'
      if (aDue !== bDue) return aDue < bDue ? -1 : 1
      return a.title.localeCompare(b.title, 'es')
    }
    const aDone = a.done_at ?? a.updated_at
    const bDone = b.done_at ?? b.updated_at
    return aDone > bDone ? -1 : 1
  })
}

export function sortTodos<T extends Todo>(
  todos: T[],
  mode: 'position' | 'due' = 'position',
): T[] {
  return mode === 'due' ? sortByDue(todos) : sortByPosition(todos)
}

export function computeShoppingCounts(
  items: ShoppingItem[],
  options: { today?: string; dueDays?: number } = {},
): ShoppingCounts {
  const today = options.today ?? todayISO()
  const dueDays = options.dueDays ?? 3
  const counts: ShoppingCounts = {
    open: 0,
    purchased: 0,
    total: items.length,
    due_soon: 0,
    overdue: 0,
  }
  for (const item of items) {
    if (item.purchased) {
      counts.purchased += 1
      continue
    }
    counts.open += 1
    if (isOverdue(item.due_date, today)) counts.overdue += 1
    else if (isDueSoon(item.due_date, today, dueDays)) counts.due_soon += 1
  }
  return counts
}

export function computeShoppingFilterCounts<T extends ShoppingItem>(
  items: T[],
  filter: Pick<ShoppingViewFilter, 'tag' | 'query'>,
  options: { today?: string; dueDays?: number } = {},
): ShoppingCounts {
  const base = filterShopping(items, { status: 'all', ...filter })
  return computeShoppingCounts(base, options)
}

export function computeShoppingTotals(items: ShoppingItem[]): ShoppingTotals {
  const totals: ShoppingTotals = {
    currency: 'MXN',
    open_minor: 0,
    purchased_minor: 0,
    total_minor: 0,
    unpriced_open: 0,
  }
  for (const item of items) {
    if (item.purchased) {
      if (item.price_minor != null) totals.purchased_minor += item.price_minor
      continue
    }
    if (item.price_minor == null) {
      totals.unpriced_open += 1
      continue
    }
    totals.open_minor += item.price_minor
  }
  totals.total_minor = totals.open_minor + totals.purchased_minor
  return totals
}

export function filterShopping<T extends ShoppingItem>(
  items: T[],
  filter: ShoppingViewFilter,
): T[] {
  const today = todayISO()
  const dueDays = filter.dueDays ?? 3
  const query = filter.query
  return items.filter((item) => {
    if (!matchesTagFilter(item.tags, filter.tag)) return false
    if (!matchesQuery(`${item.title} ${item.details ?? ''}`, query)) return false
    switch (filter.status) {
      case 'purchased':
        return item.purchased
      case 'all':
        return true
      case 'due_soon':
        return !item.purchased && isDueSoon(item.due_date, today, dueDays)
      case 'overdue':
        return !item.purchased && isOverdue(item.due_date, today)
      case 'open':
      default:
        return !item.purchased
    }
  })
}

export function sortShopping<T extends ShoppingItem>(items: T[], locale = 'es'): T[] {
  return [...items].sort((a, b) => {
    if (a.purchased !== b.purchased) return a.purchased ? 1 : -1
    if (!a.purchased) {
      const aTag = primaryTag(a.tags)
      const bTag = primaryTag(b.tags)
      if (aTag !== bTag) {
        if (!aTag) return 1
        if (!bTag) return -1
        return aTag.localeCompare(bTag, locale)
      }
      const aDue = a.due_date ?? '9999-99-99'
      const bDue = b.due_date ?? '9999-99-99'
      if (aDue !== bDue) return aDue < bDue ? -1 : 1
      return a.title.localeCompare(b.title, locale)
    }
    const aPaid = a.purchased_at ?? ''
    const bPaid = b.purchased_at ?? ''
    if (aPaid !== bPaid) return aPaid > bPaid ? -1 : 1
    return a.title.localeCompare(b.title, locale)
  })
}

export function groupShoppingByTag<T extends ShoppingItem>(
  items: T[],
  locale = 'es',
): Array<{
  tag: string
  items: T[]
}> {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const tag = primaryTag(item.tags)
    const group = groups.get(tag)
    if (group) group.push(item)
    else groups.set(tag, [item])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => {
      if (!a) return 1
      if (!b) return -1
      return a.localeCompare(b, locale)
    })
    .map(([tag, groupItems]) => ({ tag, items: groupItems }))
}

export function computeShoppingTagCounts(
  items: ShoppingItem[],
  options: { today?: string; dueDays?: number } = {},
): ShoppingTagCount[] {
  const today = options.today ?? todayISO()
  const dueDays = options.dueDays ?? 3
  const byTag = new Map<string, ShoppingTagCount>()
  for (const item of items) {
    for (const tag of item.tags) {
      const entry = byTag.get(tag) ?? {
        tag,
        open: 0,
        purchased: 0,
        total: 0,
        due_soon: 0,
        overdue: 0,
      }
      if (item.purchased) entry.purchased += 1
      else {
        entry.open += 1
        if (isOverdue(item.due_date, today)) entry.overdue += 1
        else if (isDueSoon(item.due_date, today, dueDays)) entry.due_soon += 1
      }
      entry.total += 1
      byTag.set(tag, entry)
    }
  }
  return [...byTag.values()].sort((a, b) => a.tag.localeCompare(b.tag, 'es'))
}

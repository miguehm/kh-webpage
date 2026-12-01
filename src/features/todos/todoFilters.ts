import type { TFunction } from 'i18next'
import type { Counts } from '../../domain/types'
import type { FilterOption } from '../../components/layout/FilterToolbar'

/** Same order and labels on /todos and in the subtask scope (DESIGN.md › Filtros). */
export const TODO_STATUSES = ['open', 'done', 'all', 'due_soon', 'overdue'] as const
export type TodoStatus = (typeof TODO_STATUSES)[number]

const LABEL_KEYS: Record<TodoStatus, string> = {
  open: 'todos.filters.open',
  done: 'todos.filters.done',
  all: 'todos.filters.all',
  due_soon: 'todos.filters.dueSoon',
  overdue: 'todos.filters.overdue',
}

export function todoStatusOptions(t: TFunction, counts: Counts): FilterOption<TodoStatus>[] {
  return TODO_STATUSES.map((id) => ({
    id,
    label: t(LABEL_KEYS[id]),
    count: id === 'all' ? counts.total : counts[id],
  }))
}

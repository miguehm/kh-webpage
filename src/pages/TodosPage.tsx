import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ListTodo, Plus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FilterToolbar } from '../components/layout/FilterToolbar'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Skeleton } from '../components/ui/skeleton'
import { TodoDetailSheet } from '../features/todos/TodoDetailSheet'
import { TodoEditorSheet } from '../features/todos/TodoEditorSheet'
import { TodoRow } from '../features/todos/TodoRow'
import { useLocalTodos, type TodoView } from '../db/hooks'
import { createTodoLocal, deleteTodoLocal, toggleTodoDoneLocal } from '../db/todos'
import {
  computeTodoFilterCounts,
  defaultTagsForFilter,
  filterTodos,
  sortTodos,
} from '../domain/selectors'
import { usePersistedFilters } from '../lib/usePersistedFilters'

type TodoStatus = 'open' | 'done' | 'due_soon' | 'overdue'

const filtersList: Array<{ id: TodoStatus; labelKey: string }> = [
  { id: 'open', labelKey: 'todos.filters.open' },
  { id: 'done', labelKey: 'todos.filters.done' },
  { id: 'due_soon', labelKey: 'todos.filters.dueSoon' },
  { id: 'overdue', labelKey: 'todos.filters.overdue' },
]

export function TodosPage() {
  const { t } = useTranslation()
  const todos = useLocalTodos()
  const [filters, setFilters] = usePersistedFilters<TodoStatus>(
    'kh.filters.todos.v1',
    ['open', 'done', 'due_soon', 'overdue'],
    'open',
  )
  const { status, tag } = filters
  const inheritedTag = defaultTagsForFilter(tag)[0] ?? null
  const [query, setQuery] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<TodoView | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [searchParams] = useSearchParams()
  const newParam = searchParams.get('new')

  const selected = useMemo(
    () => todos?.find((todo) => todo.id === detailId) ?? null,
    [todos, detailId],
  )

  useEffect(() => {
    if (newParam === '1') {
      setEditing(null)
      setEditorOpen(true)
    }
  }, [newParam])

  useEffect(() => {
    if (detailOpen && detailId && todos && !selected) setDetailOpen(false)
  }, [detailOpen, detailId, todos, selected])

  const filterCounts = useMemo(
    () => computeTodoFilterCounts(todos ?? [], { tag, query }),
    [todos, tag, query],
  )
  const statuses = useMemo(
    () =>
      filtersList.map((filter) => ({
        id: filter.id,
        label: t(filter.labelKey),
        count: filterCounts[filter.id],
      })),
    [filterCounts, t],
  )
  const visible = useMemo(
    () =>
      sortTodos(
        filterTodos(todos ?? [], {
          status,
          tag,
          query,
        }),
      ),
    [todos, status, tag, query],
  )
  const tags = useMemo(() => {
    const seen = new Set<string>()
    for (const todo of todos ?? []) for (const item of todo.tags) seen.add(item)
    return [...seen].sort((a, b) => a.localeCompare(b, 'es'))
  }, [todos])
  const hasUntagged = useMemo(
    () => (todos ?? []).some((todo) => todo.tags.length === 0),
    [todos],
  )

  const openNew = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const toggle = (todo: TodoView) => {
    void toggleTodoDoneLocal(todo.id).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : t('todos.toasts.updateFailed'))
    })
  }

  const removeTodo = (todo: TodoView) => {
    const snapshot = todo
    void deleteTodoLocal(todo.id).then(() => {
      setDetailOpen(false)
      toast(t('todos.toasts.deleted'), {
        action: {
          label: t('common.undo'),
          onClick: () => {
            void createTodoLocal({
              id: snapshot.id,
              text: snapshot.title,
              tags: snapshot.tags,
              details: snapshot.details,
              due_date: snapshot.due_date,
              done: snapshot.done,
            })
          },
        },
      })
    })
  }

  return (
    <>
      <PageHeader
        eyebrow={
          filterCounts.open > 0 || query !== '' || tag !== null
            ? t('todos.eyebrowOpen', { count: filterCounts.open })
            : t('todos.allDone')
        }
        title={t('todos.title')}
        actions={
          <Button size="sm" variant="outline" onClick={openNew}>
            <Plus className="h-4 w-4" />
            {t('todos.newTask')}
          </Button>
        }
      />
      <SyncStatus />

      <FilterToolbar<TodoStatus>
        search={query}
        onSearch={setQuery}
        searchPlaceholder={t('todos.searchPlaceholder')}
        statuses={statuses}
        status={status}
        onStatus={(next) => setFilters((current) => ({ ...current, status: next }))}
        tags={tags}
        tag={tag}
        onTag={(next) => setFilters((current) => ({ ...current, tag: next }))}
        hasUntagged={hasUntagged}
        active={status !== 'open' || tag !== null || query !== ''}
        onReset={() => {
          setFilters({ status: 'open', tag: null })
          setQuery('')
        }}
      />

      {todos === undefined ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ListTodo className="h-6 w-6" />}
          title={
            query || tag
              ? t('todos.empty.noResultsTitle')
              : status === 'done'
                ? t('todos.empty.doneTitle')
                : status === 'overdue'
                  ? t('todos.empty.overdueTitle')
                  : status === 'due_soon'
                    ? t('todos.empty.dueSoonTitle')
                    : t('todos.empty.openTitle')
          }
          description={
            query || tag
              ? t('todos.empty.noResultsDescription')
              : t('todos.empty.openDescription')
          }
          action={
            !query && !tag ? (
              <Button onClick={openNew}>
                <Plus className="h-4 w-4" />
                {t('todos.newTask')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="rounded-xl border border-border bg-card px-4 shadow-sm">
          {visible.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              onToggle={() => toggle(todo)}
              onOpen={() => {
                setDetailId(todo.id)
                setDetailOpen(true)
              }}
            />
          ))}
        </section>
      )}

      <TodoDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        todo={selected}
        onEdit={() => {
          if (!selected) return
          setDetailOpen(false)
          setEditing(selected)
          setEditorOpen(true)
        }}
        onToggle={() => selected && toggle(selected)}
        onDelete={() => selected && removeTodo(selected)}
      />

      <TodoEditorSheet
        open={editorOpen}
        onOpenChange={setEditorOpen}
        todo={editing}
        initialTag={inheritedTag}
      />
    </>
  )
}

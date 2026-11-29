import { useEffect, useMemo, useState } from 'react'
import { ListTodo, Plus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FilterToolbar } from '../components/layout/FilterToolbar'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Skeleton } from '../components/ui/skeleton'
import { TodoDetailSheet } from '../features/todos/TodoDetailSheet'
import { TodoEditorSheet } from '../features/todos/TodoEditorSheet'
import { TodoRow } from '../features/todos/TodoRow'
import { useLocalTodos, type TodoView } from '../db/hooks'
import { createTodoLocal, deleteTodoLocal, toggleTodoDoneLocal } from '../db/todos'
import { computeTodoCounts, filterTodos, sortTodos } from '../domain/selectors'
import { usePersistedFilters } from '../lib/usePersistedFilters'

type TodoStatus = 'open' | 'done' | 'due_soon' | 'overdue'

const filtersList: Array<{ id: TodoStatus; label: string }> = [
  { id: 'open', label: 'Abiertas' },
  { id: 'done', label: 'Hechas' },
  { id: 'due_soon', label: 'Por vencer' },
  { id: 'overdue', label: 'Vencidas' },
]

export function TodosPage() {
  const todos = useLocalTodos()
  const [filters, setFilters] = usePersistedFilters<TodoStatus>(
    'kh.filters.todos.v1',
    ['open', 'done', 'due_soon', 'overdue'],
    'open',
  )
  const { status, tag } = filters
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

  const counts = useMemo(() => computeTodoCounts(todos ?? []), [todos])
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
      toast.error(error instanceof Error ? error.message : 'No se pudo actualizar')
    })
  }

  const removeTodo = (todo: TodoView) => {
    const snapshot = todo
    void deleteTodoLocal(todo.id).then(() => {
      setDetailOpen(false)
      toast('Tarea borrada', {
        action: {
          label: 'Deshacer',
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
        eyebrow={counts.open > 0 ? `${counts.open} abiertas` : 'Todo al día'}
        title="Tareas"
        actions={
          <Button size="sm" variant="outline" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Nueva
          </Button>
        }
      />
      <SyncStatus />

      <FilterToolbar<TodoStatus>
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Buscar tareas"
        statuses={filtersList}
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
        trailing={
          <Badge variant={counts.overdue > 0 ? 'destructive' : 'outline'}>
            {counts.overdue > 0 ? `${counts.overdue} vencidas` : `${counts.done} hechas`}
          </Badge>
        }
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
              ? 'Sin resultados'
              : status === 'done'
                ? 'Aún no hay tareas hechas'
                : status === 'overdue'
                  ? 'Nada vencido'
                  : status === 'due_soon'
                    ? 'Nada por vencer'
                    : 'Nada pendiente'
          }
          description={
            query || tag
              ? 'Prueba con otra búsqueda o quita el filtro de tag.'
              : 'Apunta lo siguiente que tengas que hacer. Se guarda en el teléfono al instante.'
          }
          action={
            !query && !tag ? (
              <Button onClick={openNew}>
                <Plus className="h-4 w-4" />
                Crear tarea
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
      />
    </>
  )
}

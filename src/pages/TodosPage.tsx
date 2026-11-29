import { useEffect, useMemo, useState } from 'react'
import { ListTodo, Plus, Search } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Input } from '../components/ui/input'
import { Skeleton } from '../components/ui/skeleton'
import { TodoEditorSheet } from '../features/todos/TodoEditorSheet'
import { TodoRow } from '../features/todos/TodoRow'
import { useLocalTodos, type TodoView } from '../db/hooks'
import { toggleTodoDoneLocal } from '../db/todos'
import { computeTodoCounts, filterTodos, sortTodos } from '../domain/selectors'

type TodoStatus = 'open' | 'done' | 'due_soon' | 'overdue'

const filters: Array<{ id: TodoStatus; label: string }> = [
  { id: 'open', label: 'Abiertas' },
  { id: 'done', label: 'Hechas' },
  { id: 'due_soon', label: 'Por vencer' },
  { id: 'overdue', label: 'Vencidas' },
]

export function TodosPage() {
  const todos = useLocalTodos()
  const [status, setStatus] = useState<TodoStatus>('open')
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<TodoView | null>(null)
  const [searchParams] = useSearchParams()
  const newParam = searchParams.get('new')

  useEffect(() => {
    if (newParam === '1') {
      setEditing(null)
      setEditorOpen(true)
    }
  }, [newParam])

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

  const openNew = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const toggle = (todo: TodoView) => {
    void toggleTodoDoneLocal(todo.id).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : 'No se pudo actualizar')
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

      <div className="mb-4 flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar tareas"
            className="h-10 pl-9"
          />
        </div>
        <Badge variant={counts.overdue > 0 ? 'destructive' : 'outline'}>
          {counts.overdue > 0 ? `${counts.overdue} vencidas` : `${counts.done} hechas`}
        </Badge>
      </div>

      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => setStatus(filter.id)}
            className={
              status === filter.id
                ? 'shrink-0 rounded-full bg-foreground px-3.5 py-1.5 text-xs font-semibold text-background'
                : 'shrink-0 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground'
            }
          >
            {filter.label}
          </button>
        ))}
      </div>

      {tags.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
          <button
            type="button"
            onClick={() => setTag(null)}
            className={
              tag === null
                ? 'shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent'
                : 'shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground'
            }
          >
            Todas
          </button>
          {tags.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTag(tag === item ? null : item)}
              className={
                tag === item
                  ? 'shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent'
                  : 'shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground'
              }
            >
              #{item}
            </button>
          ))}
        </div>
      )}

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
                setEditing(todo)
                setEditorOpen(true)
              }}
            />
          ))}
        </section>
      )}

      <TodoEditorSheet
        open={editorOpen}
        onOpenChange={setEditorOpen}
        todo={editing}
      />
    </>
  )
}

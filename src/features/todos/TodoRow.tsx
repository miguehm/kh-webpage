import { CalendarDays, Check, ChevronRight } from 'lucide-react'
import type { TodoView } from '../../db/hooks'
import { formatDueDate, isOverdue } from '../../domain/dates'
import { cn } from '../../lib/cn'
import { Badge } from '../../components/ui/badge'

export function TodoRow({
  todo,
  onToggle,
  onOpen,
}: {
  todo: TodoView
  onToggle: () => void
  onOpen: () => void
}) {
  const overdue = !todo.done && isOverdue(todo.due_date)
  return (
    <article className="flex items-start gap-3 border-b border-border/70 py-3 last:border-b-0">
      <button
        type="button"
        className="mt-0.5 grid h-11 w-11 place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(event) => {
          event.stopPropagation()
          onToggle()
        }}
        aria-label={todo.done ? 'Marcar como pendiente' : 'Marcar como hecha'}
      >
        <span
          className={cn(
            'grid h-6 w-6 place-items-center rounded-[7px] border-2 border-border bg-card shadow-sm transition-colors',
            todo.done && 'border-accent bg-accent text-accent-foreground',
          )}
        >
          {todo.done && <Check className="h-4 w-4 stroke-[3]" />}
        </span>
      </button>

      <button
        type="button"
        onClick={onOpen}
        className="min-w-0 flex-1 rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-start gap-2">
          <span
            className={cn(
              'min-w-0 flex-1 text-[15px] font-medium leading-snug',
              todo.done && 'text-muted-foreground line-through',
            )}
          >
            {todo.title}
          </span>
          {todo.hasPending && (
            <span
              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
              title="Cambio pendiente de sincronizar"
            />
          )}
        </span>

        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {todo.due_date && (
            <Badge variant={overdue ? 'destructive' : 'outline'}>
              <CalendarDays className="mr-1 h-3 w-3" />
              {formatDueDate(todo.due_date)}
            </Badge>
          )}
          {todo.tags.map((tag) => (
            <span key={tag} className="text-[11px] font-medium text-muted-foreground">
              #{tag}
            </span>
          ))}
        </span>

        {todo.details && (
          <span className="mt-1 block truncate text-xs text-muted-foreground">
            {todo.details}
          </span>
        )}
      </button>

      <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground/60" />
    </article>
  )
}

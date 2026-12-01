import type { ReactNode } from 'react'
import { CalendarDays, Check, ListTree } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TodoView } from '../../db/hooks'
import { isOverdue } from '../../domain/dates'
import type { ChildCounts } from '../../domain/todoHierarchy'
import { useFormatters } from '../../i18n/useFormatters'
import { cn } from '../../lib/cn'
import { Badge } from '../../components/ui/badge'

export function TodoRow({
  todo,
  progress,
  onToggle,
  onOpen,
  onOpenSubtasks,
  actions,
}: {
  todo: TodoView
  progress?: ChildCounts
  onToggle: () => void
  onOpen: () => void
  onOpenSubtasks?: () => void
  actions?: ReactNode
}) {
  const { t } = useTranslation()
  const { formatDueDate } = useFormatters()
  const overdue = !todo.done && isOverdue(todo.due_date)
  const hasProgress = Boolean(progress && progress.total > 0)

  return (
    <article className="flex items-start gap-3 border-b border-border/70 py-3 last:border-b-0">
      <button
        type="button"
        className="mt-0.5 grid h-11 w-11 place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(event) => {
          event.stopPropagation()
          onToggle()
        }}
        aria-label={todo.done ? t('todos.row.markPending') : t('todos.row.markDone')}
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
              title={t('todos.row.pendingSync')}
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

      <div className="flex shrink-0 flex-col items-end gap-0.5">
        {hasProgress && onOpenSubtasks && (
          <button
            type="button"
            onClick={onOpenSubtasks}
            aria-label={t('todos.row.openSubtasksProgress', {
              done: progress?.done ?? 0,
              total: progress?.total ?? 0,
            })}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full"
          >
            <Badge variant={progress?.done === progress?.total ? 'accent' : 'outline'}>
              <ListTree className="mr-1 h-3 w-3" />
              {progress?.done ?? 0}/{progress?.total ?? 0}
            </Badge>
          </button>
        )}
        {actions}
      </div>
    </article>
  )
}

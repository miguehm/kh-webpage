import { CalendarDays, CheckCircle2, Circle, ListTree, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TodoView } from '../../db/hooks'
import { isOverdue } from '../../domain/dates'
import type { ChildCounts } from '../../domain/todoHierarchy'
import { useFormatters } from '../../i18n/useFormatters'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../../components/ui/sheet'
import { DetailField, DetailSection, DetailTags } from '../shared/DetailPrimitives'

export function TodoDetailSheet({
  open,
  onOpenChange,
  todo,
  progress,
  onEdit,
  onToggle,
  onDelete,
  onOpenSubtasks,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  todo: TodoView | null
  progress?: ChildCounts
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
  onOpenSubtasks?: () => void
}) {
  const { t } = useTranslation()
  const { formatDateTime, formatDueDate } = useFormatters()
  if (!todo) return null
  const overdue = !todo.done && isOverdue(todo.due_date)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Badge variant={todo.done ? 'accent' : overdue ? 'destructive' : 'outline'}>
              {todo.done ? (
                <CheckCircle2 className="mr-1 h-3 w-3" />
              ) : (
                <Circle className="mr-1 h-3 w-3" />
              )}
              {todo.done
                ? t('todos.detail.done')
                : overdue
                  ? t('todos.detail.overdue')
                  : t('todos.detail.pending')}
            </Badge>
            {todo.hasPending && <Badge variant="default">{t('common.unsynced')}</Badge>}
            {progress && progress.total > 0 && (
              <Badge variant={progress.done === progress.total ? 'accent' : 'outline'}>
                <ListTree className="mr-1 h-3 w-3" />
                {progress.done}/{progress.total}
              </Badge>
            )}
          </div>
          <SheetTitle>{todo.title}</SheetTitle>
          <SheetDescription>
            {todo.due_date ? formatDueDate(todo.due_date) : t('common.noDueDate')}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-1">
          <DetailSection title={t('todos.detail.status')}>
            <dl>
              <DetailField label={t('todos.detail.dueDate')}>
                {todo.due_date ? (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                    {formatDueDate(todo.due_date)}
                  </span>
                ) : (
                  t('todos.detail.noDate')
                )}
              </DetailField>
              <DetailField label={t('todos.detail.created')}>{formatDateTime(todo.created_at)}</DetailField>
              <DetailField label={t('todos.detail.updated')}>{formatDateTime(todo.updated_at)}</DetailField>
              {todo.done_at && (
                <DetailField label={t('todos.detail.completed')}>{formatDateTime(todo.done_at)}</DetailField>
              )}
              <DetailField label={t('common.revision')} tabular>
                {todo.revision}
              </DetailField>
            </dl>
          </DetailSection>

          <DetailSection title={t('todos.detail.tags')}>
            <DetailTags tags={todo.tags} />
          </DetailSection>

          <DetailSection title={t('todos.detail.note')}>
            {todo.details ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {todo.details}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">{t('common.noNotes')}</p>
            )}
          </DetailSection>
        </div>

        <SheetFooter>
          <Button
            type="button"
            variant="ghost"
            className="text-destructive sm:mr-auto"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
            {t('common.delete')}
          </Button>
          {onOpenSubtasks && progress && progress.total > 0 && (
            <Button type="button" variant="secondary" onClick={onOpenSubtasks}>
              <ListTree className="h-4 w-4" />
              {t('todos.row.openSubtasks')}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onToggle}>
            {todo.done ? t('todos.detail.markPending') : t('todos.detail.markDone')}
          </Button>
          <Button type="button" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
            {t('common.edit')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

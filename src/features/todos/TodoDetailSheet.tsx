import { CalendarDays, CheckCircle2, Circle, Pencil, Trash2 } from 'lucide-react'
import type { TodoView } from '../../db/hooks'
import { formatDateTime, formatDueDate, isOverdue } from '../../domain/dates'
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
  onEdit,
  onToggle,
  onDelete,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  todo: TodoView | null
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
}) {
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
              {todo.done ? 'Hecha' : overdue ? 'Vencida' : 'Pendiente'}
            </Badge>
            {todo.hasPending && <Badge variant="default">Sin sincronizar</Badge>}
          </div>
          <SheetTitle>{todo.title}</SheetTitle>
          <SheetDescription>
            {todo.due_date
              ? `Para ${formatDueDate(todo.due_date)}`
              : 'Sin fecha límite'}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-1">
          <DetailSection title="Estado">
            <dl>
              <DetailField label="Fecha límite">
                {todo.due_date ? (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                    {formatDueDate(todo.due_date)}
                  </span>
                ) : (
                  'Sin fecha'
                )}
              </DetailField>
              <DetailField label="Creada">{formatDateTime(todo.created_at)}</DetailField>
              <DetailField label="Actualizada">{formatDateTime(todo.updated_at)}</DetailField>
              {todo.done_at && (
                <DetailField label="Completada">{formatDateTime(todo.done_at)}</DetailField>
              )}
              <DetailField label="Revisión" tabular>
                {todo.revision}
              </DetailField>
            </dl>
          </DetailSection>

          <DetailSection title="Etiquetas">
            <DetailTags tags={todo.tags} />
          </DetailSection>

          <DetailSection title="Nota">
            {todo.details ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {todo.details}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Sin nota.</p>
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
            Borrar
          </Button>
          <Button type="button" variant="outline" onClick={onToggle}>
            {todo.done ? 'Marcar pendiente' : 'Marcar hecha'}
          </Button>
          <Button type="button" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
            Editar
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

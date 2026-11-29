import { CalendarDays, CheckCircle2, Circle, Pencil, Trash2 } from 'lucide-react'
import type { ShoppingView } from '../../db/hooks'
import { formatDateTime, formatDueDate, isOverdue } from '../../domain/dates'
import { formatMXN, formatQuantity } from '../../domain/money'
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

export function ShoppingDetailSheet({
  open,
  onOpenChange,
  item,
  onEdit,
  onToggle,
  onDelete,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: ShoppingView | null
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
}) {
  if (!item) return null
  const overdue = !item.purchased && isOverdue(item.due_date)
  const quantity = `${formatQuantity(item.quantity)}${item.unit ? ` ${item.unit}` : ''}`

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Badge variant={item.purchased ? 'accent' : overdue ? 'destructive' : 'outline'}>
              {item.purchased ? (
                <CheckCircle2 className="mr-1 h-3 w-3" />
              ) : (
                <Circle className="mr-1 h-3 w-3" />
              )}
              {item.purchased ? 'Comprado' : overdue ? 'Vencido' : 'Pendiente'}
            </Badge>
            {item.hasPending && <Badge variant="default">Sin sincronizar</Badge>}
          </div>
          <SheetTitle>{item.title}</SheetTitle>
          <SheetDescription>
            {quantity} · {formatMXN(item.price_minor)}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-1">
          <DetailSection title="Compra">
            <dl>
              <DetailField label="Cantidad" tabular>
                {quantity}
              </DetailField>
              <DetailField label="Importe total" tabular>
                {item.price_minor != null ? formatMXN(item.price_minor) : 'Sin precio'}
              </DetailField>
              <DetailField label="Moneda">{item.currency}</DetailField>
              <DetailField label="Fecha límite">
                {item.due_date ? (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                    {formatDueDate(item.due_date)}
                  </span>
                ) : (
                  'Sin fecha'
                )}
              </DetailField>
              {item.purchased_at && (
                <DetailField label="Comprado el">{formatDateTime(item.purchased_at)}</DetailField>
              )}
              <DetailField label="Creado">{formatDateTime(item.created_at)}</DetailField>
              <DetailField label="Actualizado">{formatDateTime(item.updated_at)}</DetailField>
              <DetailField label="Revisión" tabular>
                {item.revision}
              </DetailField>
            </dl>
          </DetailSection>

          <DetailSection title="Pasillo / etiquetas">
            <DetailTags tags={item.tags} />
          </DetailSection>

          <DetailSection title="Nota">
            {item.details ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {item.details}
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
            {item.purchased ? 'Marcar pendiente' : 'Marcar comprado'}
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

import { CalendarDays, CheckCircle2, Circle, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ShoppingView } from '../../db/hooks'
import { isOverdue } from '../../domain/dates'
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
  const { t } = useTranslation()
  const { formatDateTime, formatDueDate, formatMXN, formatQuantity } = useFormatters()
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
              {item.purchased
                ? t('shopping.detail.purchased')
                : overdue
                  ? t('shopping.detail.overdue')
                  : t('shopping.detail.pending')}
            </Badge>
            {item.hasPending && <Badge variant="default">{t('common.unsynced')}</Badge>}
          </div>
          <SheetTitle>{item.title}</SheetTitle>
          <SheetDescription>
            {quantity} · {formatMXN(item.price_minor)}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-1">
          <DetailSection title={t('shopping.detail.purchase')}>
            <dl>
              <DetailField label={t('shopping.detail.quantity')} tabular>
                {quantity}
              </DetailField>
              <DetailField label={t('shopping.detail.total')} tabular>
                {item.price_minor != null ? formatMXN(item.price_minor) : t('shopping.detail.noPrice')}
              </DetailField>
              <DetailField label={t('shopping.detail.currency')}>{item.currency}</DetailField>
              <DetailField label={t('shopping.detail.dueDate')}>
                {item.due_date ? (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                    {formatDueDate(item.due_date)}
                  </span>
                ) : (
                  t('shopping.detail.noDate')
                )}
              </DetailField>
              {item.purchased_at && (
                <DetailField label={t('shopping.detail.purchasedAt')}>{formatDateTime(item.purchased_at)}</DetailField>
              )}
              <DetailField label={t('shopping.detail.created')}>{formatDateTime(item.created_at)}</DetailField>
              <DetailField label={t('shopping.detail.updated')}>{formatDateTime(item.updated_at)}</DetailField>
              <DetailField label={t('shopping.detail.revision')} tabular>
                {item.revision}
              </DetailField>
            </dl>
          </DetailSection>

          <DetailSection title={t('shopping.detail.tags')}>
            <DetailTags tags={item.tags} />
          </DetailSection>

          <DetailSection title={t('shopping.detail.note')}>
            {item.details ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {item.details}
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
          <Button type="button" variant="outline" onClick={onToggle}>
            {item.purchased ? t('shopping.detail.markPending') : t('shopping.detail.markPurchased')}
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

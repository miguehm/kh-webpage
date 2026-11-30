import { CalendarDays, Check, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ShoppingView } from '../../db/hooks'
import { isOverdue } from '../../domain/dates'
import { useFormatters } from '../../i18n/useFormatters'
import { cn } from '../../lib/cn'
import { Badge } from '../../components/ui/badge'

export function ShoppingRow({
  item,
  onToggle,
  onOpen,
}: {
  item: ShoppingView
  onToggle: () => void
  onOpen: () => void
}) {
  const { t } = useTranslation()
  const { formatDueDate, formatMXN, formatQuantity } = useFormatters()
  const overdue = !item.purchased && isOverdue(item.due_date)
  const quantity =
    item.quantity !== 1 || item.unit
      ? `${formatQuantity(item.quantity)}${item.unit ? ` ${item.unit}` : ''}`
      : ''

  return (
    <article className="flex items-start gap-3 border-b border-border/70 py-3 last:border-b-0">
      <button
        type="button"
        className="mt-0.5 grid h-11 w-11 place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(event) => {
          event.stopPropagation()
          onToggle()
        }}
        aria-label={item.purchased ? t('shopping.row.markPending') : t('shopping.row.markPurchased')}
      >
        <span
          className={cn(
            'grid h-6 w-6 place-items-center rounded-[7px] border-2 border-border bg-card shadow-sm transition-colors',
            item.purchased && 'border-accent bg-accent text-accent-foreground',
          )}
        >
          {item.purchased && <Check className="h-4 w-4 stroke-[3]" />}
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
              item.purchased && 'text-muted-foreground line-through',
            )}
          >
            {item.title}
          </span>
          <span className="tabular shrink-0 text-sm font-semibold">
            {formatMXN(item.price_minor)}
          </span>
          {item.hasPending && (
            <span
              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
              title={t('shopping.row.pendingSync')}
            />
          )}
        </span>

        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {quantity && (
            <span className="tabular text-[11px] font-semibold text-foreground/70">
              {quantity}
            </span>
          )}
          {item.due_date && (
            <Badge variant={overdue ? 'destructive' : 'outline'}>
              <CalendarDays className="mr-1 h-3 w-3" />
              {formatDueDate(item.due_date)}
            </Badge>
          )}
          {item.tags.map((tag) => (
            <span key={tag} className="text-[11px] font-medium text-muted-foreground">
              #{tag}
            </span>
          ))}
        </span>

        {item.details && (
          <span className="mt-1 block truncate text-xs text-muted-foreground">
            {item.details}
          </span>
        )}
      </button>

      <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground/60" />
    </article>
  )
}

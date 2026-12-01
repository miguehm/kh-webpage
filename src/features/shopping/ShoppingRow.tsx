import { CalendarDays } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ShoppingView } from '../../db/hooks'
import { isOverdue } from '../../domain/dates'
import { useFormatters } from '../../i18n/useFormatters'
import { cn } from '../../lib/cn'
import { Badge } from '../../components/ui/badge'
import { Checkbox } from '../../components/ui/checkbox'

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
      <div className="mt-0.5 grid h-11 w-11 shrink-0 place-items-center">
        <Checkbox checked={item.purchased} onCheckedChange={onToggle} aria-label={item.title} />
      </div>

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
            <>
              <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="sr-only">{t('shopping.row.pendingSync')}</span>
            </>
          )}
        </span>

        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {quantity && (
            <span className="tabular text-xs font-semibold text-foreground/70">
              {quantity}
            </span>
          )}
          {item.due_date && (
            <Badge variant={overdue ? 'destructive' : 'outline'}>
              <CalendarDays aria-hidden className="mr-1 h-3 w-3" />
              {formatDueDate(item.due_date)}
            </Badge>
          )}
          {item.tags.map((tag) => (
            <span key={tag} className="text-xs font-medium text-muted-foreground">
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

    </article>
  )
}

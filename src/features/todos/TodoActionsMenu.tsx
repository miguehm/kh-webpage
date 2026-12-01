import { Fragment, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu'
import { cn } from '../../lib/cn'

export interface TodoActionItem {
  id: string
  label: string
  icon?: ReactNode
  disabled?: boolean
  destructive?: boolean
  onSelect: () => void
}

export function TodoActionsMenu({
  items,
  label,
  className,
}: {
  items: TodoActionItem[]
  label?: string
  className?: string
}) {
  const { t } = useTranslation()
  if (items.length === 0) return null
  const firstDestructive = items.findIndex((item) => item.destructive)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label ?? t('todos.row.actions')}
          className={cn(
            'grid h-11 w-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          <MoreHorizontal aria-hidden className="h-5 w-5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {firstDestructive === index && <DropdownMenuSeparator />}
            <DropdownMenuItem
              disabled={item.disabled}
              className={cn(item.destructive && 'text-destructive focus:bg-destructive/10')}
              onSelect={() => {
                item.onSelect()
              }}
            >
              {item.icon}
              {item.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

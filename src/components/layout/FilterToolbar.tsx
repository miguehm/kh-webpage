import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw, Search, Tag } from 'lucide-react'
import { UNTAGGED_TAG, type TagFilter } from '../../domain/selectors'
import { cn } from '../../lib/cn'
import { Input } from '../ui/input'

export interface FilterOption<S extends string> {
  id: S
  label: string
  count?: number
}

export function FilterToolbar<S extends string>({
  search,
  onSearch,
  searchPlaceholder,
  statuses,
  status,
  onStatus,
  tags,
  tag,
  onTag,
  hasUntagged,
  onReset,
  active,
  trailing,
  showTags = true,
}: {
  search: string
  onSearch: (value: string) => void
  searchPlaceholder: string
  statuses: readonly FilterOption<S>[]
  status: S
  onStatus: (status: S) => void
  tags: string[]
  tag: TagFilter
  onTag: (tag: TagFilter) => void
  hasUntagged: boolean
  onReset: () => void
  active: boolean
  trailing?: ReactNode
  showTags?: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="sticky top-0 z-30 -mx-4 mb-4 border-b border-border/60 bg-background/95 px-4 pb-3 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-md">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-10 pl-9"
          />
        </div>
        {trailing}
        {active && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('filters.clear')}
          </button>
        )}
      </div>

      <div className="-mx-1 mt-2 flex flex-wrap gap-1.5 px-1">
        {statuses.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => onStatus(filter.id)}
            aria-pressed={status === filter.id}
            aria-label={
              filter.count === undefined
                ? filter.label
                : `${filter.label}, ${t('common.itemCount', { count: filter.count })}`
            }
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors',
              status === filter.id
                ? 'bg-foreground text-background'
                : 'border border-border bg-card text-muted-foreground',
            )}
          >
            {filter.label}
            {filter.count !== undefined && (
              <span
                className={cn(
                  'tabular text-[10px] leading-none',
                  status === filter.id ? 'opacity-80' : 'opacity-60',
                )}
              >
                {filter.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {showTags && (tags.length > 0 || hasUntagged || tag === UNTAGGED_TAG) && (
        <div className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1">
          <button
            type="button"
            onClick={() => onTag(null)}
            className={cn(
              'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
              tag === null
                ? 'bg-accent/15 text-accent'
                : 'border border-border text-muted-foreground',
            )}
          >
            {t('filters.all')}
          </button>
          {hasUntagged && (
            <button
              type="button"
              onClick={() => onTag(UNTAGGED_TAG)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                tag === UNTAGGED_TAG
                  ? 'bg-accent/15 text-accent'
                  : 'border border-border text-muted-foreground',
              )}
            >
              <Tag className="h-3 w-3" />
              {t('filters.untagged')}
            </button>
          )}
          {tags.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onTag(tag === value ? null : value)}
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                tag === value
                  ? 'bg-accent/15 font-semibold text-accent'
                  : 'border border-border text-muted-foreground',
              )}
            >
              #{value}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

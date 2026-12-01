import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw, Search, Tag } from 'lucide-react'
import { UNTAGGED_TAG, type TagFilter } from '../../domain/selectors'
import { Button } from '../ui/button'
import { Chip } from '../ui/chip'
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
    <div className="sticky top-0 z-30 -mx-4 mb-4 border-b border-border/60 bg-background/95 px-4 pb-1.5 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-md">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-11 pl-9"
          />
        </div>
        {trailing}
        {active && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="shrink-0 px-2 text-muted-foreground hover:text-foreground"
          >
            <RotateCcw aria-hidden className="h-3.5 w-3.5" />
            {t('filters.clear')}
          </Button>
        )}
      </div>

      <div
        role="group"
        aria-label={t('common.status')}
        className="no-scrollbar -mx-4 mt-1.5 flex gap-2 overflow-x-auto px-4 py-1.5"
      >
        {statuses.map((filter) => (
          <Chip
            key={filter.id}
            pressed={status === filter.id}
            onClick={() => onStatus(filter.id)}
            aria-label={
              filter.count === undefined
                ? undefined
                : `${filter.label}, ${t('common.itemCount', { count: filter.count })}`
            }
          >
            {filter.label}
            {filter.count !== undefined && (
              <span aria-hidden className="tabular opacity-70">
                {filter.count}
              </span>
            )}
          </Chip>
        ))}
      </div>

      {showTags && (tags.length > 0 || hasUntagged || tag === UNTAGGED_TAG) && (
        <div
          role="group"
          aria-label={t('common.tags')}
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1.5"
        >
          <Chip pressed={tag === null} onClick={() => onTag(null)}>
            {t('filters.all')}
          </Chip>
          {hasUntagged && (
            <Chip pressed={tag === UNTAGGED_TAG} onClick={() => onTag(UNTAGGED_TAG)}>
              <Tag aria-hidden className="h-3 w-3" />
              {t('filters.untagged')}
            </Chip>
          )}
          {tags.map((value) => (
            <Chip
              key={value}
              pressed={tag === value}
              onClick={() => onTag(tag === value ? null : value)}
              className="font-medium"
            >
              #{value}
            </Chip>
          ))}
        </div>
      )}
    </div>
  )
}

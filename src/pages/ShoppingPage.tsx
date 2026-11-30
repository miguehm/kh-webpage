import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, ShoppingBasket, SlidersHorizontal, Tag, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FilterToolbar } from '../components/layout/FilterToolbar'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Input } from '../components/ui/input'
import { Progress } from '../components/ui/progress'
import { Skeleton } from '../components/ui/skeleton'
import { ShoppingDetailSheet } from '../features/shopping/ShoppingDetailSheet'
import { ShoppingEditorSheet } from '../features/shopping/ShoppingEditorSheet'
import { ShoppingRow } from '../features/shopping/ShoppingRow'
import { useLocalShopping, type ShoppingView } from '../db/hooks'
import {
  clearPurchasedLocal,
  createShoppingLocal,
  deleteShoppingLocal,
  toggleShoppingPurchasedLocal,
} from '../db/shopping'
import {
  computeShoppingCounts,
  computeShoppingTotals,
  defaultTagsForFilter,
  filterShopping,
  groupShoppingByTag,
  sortShopping,
} from '../domain/selectors'
import { useFormatters } from '../i18n/useFormatters'
import { usePersistedFilters } from '../lib/usePersistedFilters'

type ShoppingStatus = 'open' | 'purchased' | 'all' | 'due_soon' | 'overdue'

const filtersList: Array<{ id: ShoppingStatus; labelKey: string }> = [
  { id: 'open', labelKey: 'shopping.filters.open' },
  { id: 'purchased', labelKey: 'shopping.filters.purchased' },
  { id: 'all', labelKey: 'shopping.filters.all' },
  { id: 'due_soon', labelKey: 'shopping.filters.dueSoon' },
  { id: 'overdue', labelKey: 'shopping.filters.overdue' },
]

export function ShoppingPage() {
  const { t } = useTranslation()
  const { formatMXN } = useFormatters()
  const items = useLocalShopping()
  const [filters, setFilters] = usePersistedFilters<ShoppingStatus>(
    'kh.filters.shopping.v1',
    ['open', 'purchased', 'all', 'due_soon', 'overdue'],
    'open',
  )
  const { status, tag } = filters
  const inheritedTag = defaultTagsForFilter(tag)[0] ?? null
  const [query, setQuery] = useState('')
  const [quickText, setQuickText] = useState('')
  const [skipQuickTag, setSkipQuickTag] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<ShoppingView | null>(null)
  const [editorSeed, setEditorSeed] = useState('')
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [searchParams] = useSearchParams()
  const sharedText = searchParams.get('text')
  const newParam = searchParams.get('new')

  const selected = useMemo(
    () => items?.find((item) => item.id === detailId) ?? null,
    [items, detailId],
  )

  useEffect(() => {
    if (newParam === '1') {
      setEditing(null)
      setEditorSeed('')
      setEditorOpen(true)
    }
    if (sharedText) {
      setQuickText(sharedText.slice(0, 300))
    }
  }, [newParam, sharedText])

  useEffect(() => {
    if (detailOpen && detailId && items && !selected) setDetailOpen(false)
  }, [detailOpen, detailId, items, selected])

  useEffect(() => {
    setSkipQuickTag(false)
  }, [tag])

  const allCounts = useMemo(() => computeShoppingCounts(items ?? []), [items])
  const filterBase = useMemo(
    () => filterShopping(items ?? [], { status: 'all', tag, query }),
    [items, tag, query],
  )
  const filterCounts = useMemo(() => computeShoppingCounts(filterBase), [filterBase])
  const filterTotals = useMemo(() => computeShoppingTotals(filterBase), [filterBase])
  const visible = useMemo(
    () =>
      sortShopping(
        filterShopping(items ?? [], {
          status,
          tag,
          query,
        }),
      ),
    [items, status, tag, query],
  )

  const pendingItems = visible.filter((item) => !item.purchased)
  const purchasedItems = visible.filter((item) => item.purchased)
  const groups = useMemo(() => groupShoppingByTag(pendingItems), [pendingItems])

  const allTags = useMemo(() => {
    const seen = new Set<string>()
    for (const item of items ?? []) for (const value of item.tags) seen.add(value)
    return [...seen].sort((a, b) => a.localeCompare(b, 'es'))
  }, [items])
  const hasUntagged = useMemo(
    () => (items ?? []).some((item) => item.tags.length === 0),
    [items],
  )

  const progress =
    filterCounts.total > 0 ? (filterCounts.purchased / filterCounts.total) * 100 : 0
  const statuses = useMemo(
    () => filtersList.map((filter) => ({ id: filter.id, label: t(filter.labelKey) })),
    [t],
  )

  const openNew = (seed = '') => {
    setEditing(null)
    setEditorSeed(seed)
    setEditorOpen(true)
  }

  const quickAdd = async (event: React.FormEvent) => {
    event.preventDefault()
    const text = quickText.trim()
    if (!text) return
    setAdding(true)
    try {
      await createShoppingLocal({
        text,
        tags: skipQuickTag ? [] : defaultTagsForFilter(tag),
      })
      setQuickText('')
      setSkipQuickTag(false)
      toast.success(t('shopping.toasts.added'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('shopping.toasts.addFailed'))
    } finally {
      setAdding(false)
    }
  }

  const toggle = (item: ShoppingView) => {
    void toggleShoppingPurchasedLocal(item.id).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : t('shopping.toasts.updateFailed'))
    })
  }

  const removeItem = (item: ShoppingView) => {
    const snapshot = item
    void deleteShoppingLocal(item.id).then(() => {
      setDetailOpen(false)
      toast(t('shopping.toasts.deleted'), {
        action: {
          label: t('common.undo'),
          onClick: () => {
            void createShoppingLocal({
              id: snapshot.id,
              text: snapshot.title,
              tags: snapshot.tags,
              details: snapshot.details,
              due_date: snapshot.due_date,
              quantity: snapshot.quantity,
              unit: snapshot.unit,
              price_minor: snapshot.price_minor,
              purchased: snapshot.purchased,
            })
          },
        },
      })
    })
  }

  const clearPurchased = () => {
    if (allCounts.purchased === 0) return
    if (!window.confirm(t('shopping.confirm.clearPurchased'))) return
    void clearPurchasedLocal().then(() => toast.success(t('shopping.toasts.cleared')))
  }

  return (
    <>
      <PageHeader
        eyebrow={
          filterCounts.open > 0 || query !== '' || tag !== null
            ? t('shopping.eyebrowOpen', { count: filterCounts.open })
            : t('shopping.allDone')
        }
        title={t('shopping.title')}
        actions={
          <Button size="sm" variant="outline" onClick={() => openNew()}>
            <Plus className="h-4 w-4" />
            {t('shopping.add')}
          </Button>
        }
      />
      <SyncStatus />

      <section className="mb-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {t('shopping.summary.estimated')}
            </p>
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight">
              {formatMXN(filterTotals.open_minor)}
            </p>
          </div>
          <Badge variant="accent">
            {t('shopping.summary.progress', {
              purchased: filterCounts.purchased,
              total: filterCounts.total,
            })}
          </Badge>
        </div>
        <Progress value={progress} className="mt-4" />
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {filterTotals.unpriced_open > 0
              ? t('shopping.summary.unpriced', { count: filterTotals.unpriced_open })
              : t('shopping.summary.allPriced')}
          </span>
          <span>{t('shopping.summary.total', { amount: formatMXN(filterTotals.total_minor) })}</span>
        </div>
      </section>

      <form onSubmit={quickAdd} className="mb-4 space-y-1.5">
        <div className="flex items-center gap-2">
          <Input
            value={quickText}
            onChange={(event) => setQuickText(event.target.value)}
            placeholder={t('shopping.quickAddPlaceholder')}
            className="h-11 flex-1"
            maxLength={300}
          />
          <Button type="submit" size="icon" disabled={adding || !quickText.trim()} aria-label={t('shopping.add')}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => openNew(quickText)}
            aria-label={t('shopping.addWithDetails')}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
        </div>

        {inheritedTag && (
          <button
            type="button"
            onClick={() => setSkipQuickTag((value) => !value)}
            aria-pressed={!skipQuickTag}
            className="group flex min-h-9 w-fit items-center gap-1.5 rounded-md px-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Tag className="h-3 w-3 shrink-0" />
            <span>
              {skipQuickTag
                ? t('common.untagged')
                : t('shopping.quickAddWithTag', { tag: inheritedTag })}
            </span>
            <span className="font-semibold text-foreground/80 underline-offset-2 group-hover:underline">
              {skipQuickTag
                ? t('shopping.quickAddUseTag', { tag: inheritedTag })
                : t('common.remove')}
            </span>
          </button>
        )}
      </form>

      <FilterToolbar<ShoppingStatus>
        search={query}
        onSearch={setQuery}
        searchPlaceholder={t('shopping.searchPlaceholder')}
        statuses={statuses}
        status={status}
        onStatus={(next) => setFilters((current) => ({ ...current, status: next }))}
        tags={allTags}
        tag={tag}
        onTag={(next) => setFilters((current) => ({ ...current, tag: next }))}
        hasUntagged={hasUntagged}
        active={status !== 'open' || tag !== null || query !== ''}
        onReset={() => {
          setFilters({ status: 'open', tag: null })
          setQuery('')
        }}
      />

      {items === undefined ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ShoppingBasket className="h-6 w-6" />}
          title={
            query || tag
              ? t('shopping.empty.noResultsTitle')
              : status === 'purchased'
                ? t('shopping.empty.purchasedTitle')
                : t('shopping.empty.openTitle')
          }
          description={
            query || tag
              ? t('shopping.empty.noResultsDescription')
              : t('shopping.empty.openDescription')
          }
          action={
            !query && !tag ? (
              <Button onClick={() => openNew()}>
                <Plus className="h-4 w-4" />
                {t('shopping.empty.addAction')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.tag || 'sin-tag'}>
              <h2 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {group.tag ? `#${group.tag}` : t('common.untagged')}
              </h2>
              <div className="rounded-xl border border-border bg-card px-4 shadow-sm">
                {group.items.map((item) => (
                  <ShoppingRow
                    key={item.id}
                    item={item}
                    onToggle={() => toggle(item)}
                    onOpen={() => {
                      setDetailId(item.id)
                      setDetailOpen(true)
                    }}
                  />
                ))}
              </div>
            </section>
          ))}

          {purchasedItems.length > 0 && (
            <section>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {t('shopping.sections.purchased')}
                </h2>
                <button
                  type="button"
                  onClick={clearPurchased}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                  {t('shopping.sections.clear')}
                </button>
              </div>
              <div className="rounded-xl border border-border bg-card px-4 shadow-sm">
                {purchasedItems.map((item) => (
                  <ShoppingRow
                    key={item.id}
                    item={item}
                    onToggle={() => toggle(item)}
                    onOpen={() => {
                      setDetailId(item.id)
                      setDetailOpen(true)
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ShoppingDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        item={selected}
        onEdit={() => {
          if (!selected) return
          setDetailOpen(false)
          setEditing(selected)
          setEditorOpen(true)
        }}
        onToggle={() => selected && toggle(selected)}
        onDelete={() => selected && removeItem(selected)}
      />

      <ShoppingEditorSheet
        open={editorOpen}
        onOpenChange={setEditorOpen}
        item={editing}
        initialText={editorSeed}
        initialTag={inheritedTag}
        onSaved={() => setQuickText('')}
      />
    </>
  )
}

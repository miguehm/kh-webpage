import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CornerDownLeft, Plus, ShoppingBasket, Tag, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FilterToolbar, type FilterOption } from '../components/layout/FilterToolbar'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { ConfirmSheet } from '../components/ui/confirm-sheet'
import { EmptyState } from '../components/ui/empty-state'
import { Fab } from '../components/ui/fab'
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
import type { ShoppingCounts } from '../domain/types'
import { useFormatters } from '../i18n/useFormatters'
import { usePersistedFilters } from '../lib/usePersistedFilters'

/** Same order as tasks (DESIGN.md › Filtros). */
const SHOPPING_STATUSES = ['open', 'purchased', 'all', 'due_soon', 'overdue'] as const
type ShoppingStatus = (typeof SHOPPING_STATUSES)[number]

const LABEL_KEYS: Record<ShoppingStatus, string> = {
  open: 'shopping.filters.open',
  purchased: 'shopping.filters.purchased',
  all: 'shopping.filters.all',
  due_soon: 'shopping.filters.dueSoon',
  overdue: 'shopping.filters.overdue',
}

function countFor(id: ShoppingStatus, counts: ShoppingCounts): number {
  return id === 'all' ? counts.total : counts[id]
}

export function ShoppingPage() {
  const { t, i18n } = useTranslation()
  const { formatMXN } = useFormatters()
  const items = useLocalShopping()
  const [filters, setFilters] = usePersistedFilters<ShoppingStatus>(
    'kh.filters.shopping.v1',
    SHOPPING_STATUSES,
    'open',
  )
  const { status, tag } = filters
  const inheritedTag = defaultTagsForFilter(tag)[0] ?? null
  const [query, setQuery] = useState('')
  const [quickText, setQuickText] = useState('')
  const quickInput = useRef<HTMLInputElement>(null)
  const [skipQuickTag, setSkipQuickTag] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<ShoppingView | null>(null)
  const [editorSeed, setEditorSeed] = useState('')
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [searchParams] = useSearchParams()
  const sharedText = searchParams.get('text')
  const newParam = searchParams.get('new')
  const locale = i18n.language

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
    () => sortShopping(filterShopping(items ?? [], { status, tag, query }), locale),
    [items, status, tag, query, locale],
  )

  const pendingItems = useMemo(() => visible.filter((item) => !item.purchased), [visible])
  const purchasedItems = useMemo(() => visible.filter((item) => item.purchased), [visible])
  const groups = useMemo(() => groupShoppingByTag(pendingItems, locale), [pendingItems, locale])

  const allTags = useMemo(() => {
    const seen = new Set<string>()
    for (const item of items ?? []) for (const value of item.tags) seen.add(value)
    return [...seen].sort((a, b) => a.localeCompare(b, locale))
  }, [items, locale])
  const hasUntagged = useMemo(
    () => (items ?? []).some((item) => item.tags.length === 0),
    [items],
  )

  const progress =
    filterCounts.total > 0 ? (filterCounts.purchased / filterCounts.total) * 100 : 0
  const progressLabel = t('shopping.summary.progress', {
    purchased: filterCounts.purchased,
    total: filterCounts.total,
  })
  const statuses = useMemo<FilterOption<ShoppingStatus>[]>(
    () =>
      SHOPPING_STATUSES.map((id) => ({
        id,
        label: t(LABEL_KEYS[id]),
        count: countFor(id, filterCounts),
      })),
    [filterCounts, t],
  )

  const openNew = (seed = '') => {
    setEditing(null)
    setEditorSeed(seed)
    setEditorOpen(true)
  }

  const openDetail = (item: ShoppingView) => {
    setDetailId(item.id)
    setDetailOpen(true)
  }

  // The new row appears in the list: no success toast (DESIGN.md › Feedback).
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
      // Keep the keyboard up for the next item, even after tapping the icon.
      quickInput.current?.focus()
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

  const resetFilters = () => {
    setFilters({ status: 'open', tag: null })
    setQuery('')
  }

  const renderRows = (rows: ShoppingView[]) => (
    <div className="rounded-xl border border-border bg-card px-4">
      {rows.map((item) => (
        <ShoppingRow
          key={item.id}
          item={item}
          onToggle={() => toggle(item)}
          onOpen={() => openDetail(item)}
        />
      ))}
    </div>
  )

  return (
    <>
      <PageHeader
        eyebrow={
          filterCounts.open > 0 || query !== '' || tag !== null
            ? t('shopping.eyebrowOpen', { count: filterCounts.open })
            : t('shopping.allDone')
        }
        title={t('shopping.title')}
      />
      {/* Full editor, seeded with whatever is typed in the quick add field. */}
      <Fab
        aria-label={t('shopping.editor.newTitle')}
        onClick={() => openNew(quickText)}
        hidden={editorOpen || detailOpen || clearOpen}
      />
      <SyncStatus />

      <section className="mb-4 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-overline">{t('shopping.summary.estimated')}</p>
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight">
              {formatMXN(filterTotals.open_minor)}
            </p>
          </div>
          <Badge variant="accent" className="tabular">
            {progressLabel}
          </Badge>
        </div>
        <Progress value={progress} className="mt-3" aria-label={progressLabel} />
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {filterTotals.unpriced_open > 0
              ? t('shopping.summary.unpriced', { count: filterTotals.unpriced_open })
              : t('shopping.summary.allPriced')}
          </span>
          <span className="tabular">
            {t('shopping.summary.total', { amount: formatMXN(filterTotals.total_minor) })}
          </span>
        </div>
      </section>

      <form onSubmit={quickAdd} className="mb-4 space-y-1.5">
        {/* Enter saves. No "+" of its own: the FAB is the only add button. */}
        <div className="relative">
          <Input
            ref={quickInput}
            value={quickText}
            onChange={(event) => setQuickText(event.target.value)}
            placeholder={t('shopping.quickAddPlaceholder')}
            aria-label={t('shopping.quickAddPlaceholder')}
            enterKeyHint="done"
            className={quickText.trim() ? 'h-11 pr-12' : 'h-11'}
            maxLength={300}
          />
          {quickText.trim() && (
            <button
              type="submit"
              disabled={adding}
              aria-label={t('shopping.add')}
              title={t('shopping.add')}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-md text-primary transition-colors hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <CornerDownLeft aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>

        {inheritedTag && (
          <button
            type="button"
            onClick={() => setSkipQuickTag((value) => !value)}
            aria-pressed={!skipQuickTag}
            className="group flex min-h-11 w-fit items-center gap-1.5 rounded-md px-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Tag aria-hidden className="h-3 w-3 shrink-0" />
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
        onReset={resetFilters}
      />

      {items === undefined ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ShoppingBasket aria-hidden className="h-6 w-6" />}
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
            query || tag ? (
              <Button variant="outline" onClick={resetFilters}>
                {t('common.clear')}
              </Button>
            ) : (
              <Button onClick={() => openNew()}>
                <Plus aria-hidden className="h-4 w-4" />
                {t('shopping.empty.addAction')}
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.tag || 'sin-tag'}>
              <h2 className="text-overline mb-2 px-1">
                {group.tag ? `#${group.tag}` : t('common.untagged')}
              </h2>
              {renderRows(group.items)}
            </section>
          ))}

          {purchasedItems.length > 0 && (
            <section>
              <div className="mb-1 flex items-center justify-between px-1">
                <h2 className="text-overline">{t('shopping.sections.purchased')}</h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setClearOpen(true)}
                  className="-mr-2 text-destructive"
                >
                  <Trash2 aria-hidden className="h-3.5 w-3.5" />
                  {t('shopping.sections.clear')}
                </Button>
              </div>
              {renderRows(purchasedItems)}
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

      <ConfirmSheet
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('shopping.confirm.clearPurchased')}
        description={t('shopping.confirm.clearPurchasedDescription', {
          count: allCounts.purchased,
        })}
        confirmLabel={t('shopping.confirm.clearPurchasedAction')}
        onConfirm={() => clearPurchasedLocal().then(() => undefined)}
      />
    </>
  )
}

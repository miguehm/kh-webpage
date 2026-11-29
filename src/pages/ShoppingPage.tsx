import { useEffect, useMemo, useState } from 'react'
import { CheckCheck, Plus, ShoppingBasket, SlidersHorizontal, Trash2 } from 'lucide-react'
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
  markShoppingPurchasedLocal,
  toggleShoppingPurchasedLocal,
} from '../db/shopping'
import {
  computeShoppingCounts,
  computeShoppingTotals,
  filterShopping,
  groupShoppingByTag,
  sortShopping,
} from '../domain/selectors'
import { formatMXN } from '../domain/money'
import { usePersistedFilters } from '../lib/usePersistedFilters'

type ShoppingStatus = 'open' | 'purchased' | 'all' | 'due_soon' | 'overdue'

const filtersList: Array<{ id: ShoppingStatus; label: string }> = [
  { id: 'open', label: 'Pendientes' },
  { id: 'purchased', label: 'Comprados' },
  { id: 'all', label: 'Todos' },
  { id: 'due_soon', label: 'Por vencer' },
  { id: 'overdue', label: 'Vencidos' },
]

export function ShoppingPage() {
  const items = useLocalShopping()
  const [filters, setFilters] = usePersistedFilters<ShoppingStatus>(
    'kh.filters.shopping.v1',
    ['open', 'purchased', 'all', 'due_soon', 'overdue'],
    'open',
  )
  const { status, tag } = filters
  const [query, setQuery] = useState('')
  const [quickText, setQuickText] = useState('')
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

  const counts = useMemo(() => computeShoppingCounts(items ?? []), [items])
  const totals = useMemo(() => computeShoppingTotals(items ?? []), [items])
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

  const progress = counts.total > 0 ? (counts.purchased / counts.total) * 100 : 0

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
      await createShoppingLocal({ text })
      setQuickText('')
      toast.success('Añadido a la lista')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo añadir')
    } finally {
      setAdding(false)
    }
  }

  const toggle = (item: ShoppingView) => {
    void toggleShoppingPurchasedLocal(item.id).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : 'No se pudo actualizar')
    })
  }

  const removeItem = (item: ShoppingView) => {
    const snapshot = item
    void deleteShoppingLocal(item.id).then(() => {
      setDetailOpen(false)
      toast('Ítem borrado', {
        action: {
          label: 'Deshacer',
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

  const buyAll = () => {
    if (pendingItems.length === 0) return
    if (!window.confirm(`¿Marcar ${pendingItems.length} ítems como comprados?`)) return
    void markShoppingPurchasedLocal(
      pendingItems.map((item) => item.id),
      true,
    ).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : 'No se pudo actualizar')
    })
  }

  const clearPurchased = () => {
    if (counts.purchased === 0) return
    if (!window.confirm('¿Vaciar los ítems comprados?')) return
    void clearPurchasedLocal().then(() => toast.success('Comprados eliminados'))
  }

  return (
    <>
      <PageHeader
        eyebrow={counts.open > 0 ? `${counts.open} pendientes` : 'Al día'}
        title="Compras"
        actions={
          <>
            {counts.open > 0 && (
              <Button
                size="icon-sm"
                variant="outline"
                onClick={buyAll}
                aria-label="Marcar todo como comprado"
              >
                <CheckCheck className="h-4 w-4" />
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => openNew()}>
              <Plus className="h-4 w-4" />
              Añadir
            </Button>
          </>
        }
      />
      <SyncStatus />

      <section className="mb-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Estimado pendiente
            </p>
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight">
              {formatMXN(totals.open_minor)}
            </p>
          </div>
          <Badge variant="accent">
            {counts.purchased} de {counts.total}
          </Badge>
        </div>
        <Progress value={progress} className="mt-4" />
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {totals.unpriced_open > 0
              ? `${totals.unpriced_open} sin precio`
              : 'Todos con precio'}
          </span>
          <span>{formatMXN(totals.total_minor)} total</span>
        </div>
      </section>

      <form onSubmit={quickAdd} className="mb-4 flex items-center gap-2">
        <Input
          value={quickText}
          onChange={(event) => setQuickText(event.target.value)}
          placeholder="Añadir a la lista…"
          className="h-11 flex-1"
          maxLength={300}
        />
        <Button type="submit" size="icon" disabled={adding || !quickText.trim()} aria-label="Añadir">
          <Plus className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => openNew(quickText)}
          aria-label="Añadir con detalles"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </Button>
      </form>

      <FilterToolbar<ShoppingStatus>
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Buscar en la lista"
        statuses={filtersList}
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
          title={query || tag ? 'Sin resultados' : status === 'purchased' ? 'Nada comprado' : 'La lista está vacía'}
          description={
            query || tag
              ? 'Prueba con otra búsqueda o quita el filtro de tag.'
              : 'Añade lo primero que falte en la cocina. Se guarda en el teléfono aunque no tengas datos.'
          }
          action={
            !query && !tag ? (
              <Button onClick={() => openNew()}>
                <Plus className="h-4 w-4" />
                Añadir a la lista
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.tag || 'sin-tag'}>
              <h2 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {group.tag ? `#${group.tag}` : 'Sin etiqueta'}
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
                  Comprados
                </h2>
                <button
                  type="button"
                  onClick={clearPurchased}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                  Vaciar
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
        onSaved={() => setQuickText('')}
      />
    </>
  )
}

import { Plus, ShoppingBasket } from 'lucide-react'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncBanner } from '../components/layout/SyncBanner'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Progress } from '../components/ui/progress'

const filters = ['Pendientes', 'Comprados', 'Todos']

export function ShoppingPage() {
  return (
    <>
      <PageHeader
        eyebrow="MXN"
        title="Compras"
        actions={
          <Button size="sm" variant="outline" aria-label="Añadir compra">
            <Plus className="h-4 w-4" />
            Añadir
          </Button>
        }
      />
      <SyncBanner state="idle" pending={0} />

      <section className="mb-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Estimado pendiente
            </p>
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight">$0.00</p>
          </div>
          <Badge variant="accent">0 de 0</Badge>
        </div>
        <Progress value={0} className="mt-4" />
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>0 sin precio</span>
          <span>0 comprados</span>
        </div>
      </section>

      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        {filters.map((filter, index) => (
          <button
            key={filter}
            type="button"
            className={
              index === 0
                ? 'shrink-0 rounded-full bg-foreground px-3.5 py-1.5 text-xs font-semibold text-background'
                : 'shrink-0 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground'
            }
          >
            {filter}
          </button>
        ))}
      </div>

      <EmptyState
        icon={<ShoppingBasket className="h-6 w-6" />}
        title="La lista está vacía"
        description="Añade lo primero que falte en la cocina. Se guardará en el teléfono aunque no tengas datos."
        action={
          <Button>
            <Plus className="h-4 w-4" />
            Añadir a la lista
          </Button>
        }
      />
    </>
  )
}

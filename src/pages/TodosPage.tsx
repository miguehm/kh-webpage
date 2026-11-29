import { ListTodo, Plus } from 'lucide-react'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncBanner } from '../components/layout/SyncBanner'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'

const filters = ['Abiertas', 'Hechas', 'Por vencer', 'Vencidas']

export function TodosPage() {
  return (
    <>
      <PageHeader
        eyebrow="Hoy"
        title="Tareas"
        actions={
          <Button size="sm" variant="outline" aria-label="Nueva tarea">
            <Plus className="h-4 w-4" />
            Nueva
          </Button>
        }
      />
      <SyncBanner state="idle" pending={0} />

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
        icon={<ListTodo className="h-6 w-6" />}
        title="Nada pendiente"
        description="Cuando apuntes algo, aparecerá aquí. Puedes usar #tags y fechas límite."
        action={
          <Button>
            <Plus className="h-4 w-4" />
            Crear tarea
          </Button>
        }
      />
    </>
  )
}

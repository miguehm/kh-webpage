import { ChevronRight, Cloud, Database, KeyRound, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { PageHeader } from '../components/layout/PageHeader'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Separator } from '../components/ui/separator'

function SettingsRow({
  icon,
  title,
  description,
  value,
}: {
  icon: ReactNode
  title: string
  description: string
  value?: string
}) {
  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/40"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{description}</span>
      </span>
      {value && <span className="text-xs text-muted-foreground">{value}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  )
}

export function SettingsPage() {
  return (
    <>
      <PageHeader eyebrow="Kh" title="Ajustes" />

      <section className="mb-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={<Cloud className="h-4 w-4" />}
          title="Servidor"
          description="hnmd.miguehm.com"
          value="Conectado"
        />
        <Separator />
        <SettingsRow
          icon={<KeyRound className="h-4 w-4" />}
          title="API key"
          description="Guardada en este dispositivo"
          value="••••••"
        />
        <Separator />
        <SettingsRow
          icon={<RefreshCw className="h-4 w-4" />}
          title="Sincronización"
          description="Automática al abrir y al recuperar conexión"
          value="0 pendientes"
        />
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={<Database className="h-4 w-4" />}
          title="Datos locales"
          description="Exportar copia o borrar este dispositivo"
        />
      </section>

      <div className="mt-6 flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span>Kh 0.1.0</span>
        <Badge variant="outline">offline-first</Badge>
      </div>

      <Button variant="ghost" className="mt-3 w-full text-muted-foreground">
        Ver diagnóstico
      </Button>
    </>
  )
}

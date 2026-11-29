import { CloudOff, RefreshCw, TriangleAlert } from 'lucide-react'
import { cn } from '../../lib/cn'

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error' | 'auth'

export function SyncBanner({
  state,
  pending,
  message,
  onRetry,
}: {
  state: SyncState
  pending: number
  message?: string
  onRetry?: () => void
}) {
  if (state === 'idle' && pending === 0) return null

  const offline = state === 'offline'
  const error = state === 'error' || state === 'auth'

  return (
    <div
      className={cn(
        'mb-4 flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium',
        offline
          ? 'border-border bg-secondary/60 text-muted-foreground'
          : error
            ? 'border-destructive/25 bg-destructive/10 text-destructive'
            : 'border-primary/20 bg-primary/8 text-primary',
      )}
    >
      {offline ? (
        <CloudOff className="h-4 w-4 shrink-0" />
      ) : error ? (
        <TriangleAlert className="h-4 w-4 shrink-0" />
      ) : (
        <RefreshCw className="h-4 w-4 shrink-0 animate-spin" />
      )}
      <span className="min-w-0 flex-1">
        {message ??
          (offline
            ? `Sin conexión${pending ? ` · ${pending} cambio${pending === 1 ? '' : 's'} pendiente${pending === 1 ? '' : 's'}` : ''}`
            : error
              ? 'No se pudo sincronizar'
              : `Sincronizando${pending ? ` · ${pending} pendiente${pending === 1 ? '' : 's'}` : ''}`)}
      </span>
      {error && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-current/30 px-2 py-1 text-[11px] font-semibold"
        >
          Reintentar
        </button>
      )}
    </div>
  )
}

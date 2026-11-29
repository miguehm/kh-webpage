import { CloudOff, CloudUpload, RefreshCw, TriangleAlert } from 'lucide-react'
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
  if (state === 'syncing' && pending === 0) return null

  const offline = state === 'offline'
  const error = state === 'error' || state === 'auth'
  const syncing = state === 'syncing'
  const pendingLabel =
    pending > 0
      ? `${pending} cambio${pending === 1 ? '' : 's'} pendiente${pending === 1 ? '' : 's'}`
      : ''

  if (error) {
    return (
      <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
        <TriangleAlert className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1">
          {message ?? 'No se pudo sincronizar'}
          {pendingLabel ? ` · ${pendingLabel}` : ''}
        </span>
        {onRetry && (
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

  return (
    <div
      className={cn(
        'mb-4 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
        offline
          ? 'border-border bg-secondary/60 text-muted-foreground'
          : 'border-primary/15 bg-primary/8 text-primary',
      )}
    >
      {offline ? (
        <CloudOff className="h-3.5 w-3.5 shrink-0" />
      ) : syncing ? (
        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
      ) : (
        <CloudUpload className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>
        {offline
          ? `Sin conexión${pendingLabel ? ` · ${pendingLabel}` : ''}`
          : syncing
            ? `Sincronizando${pendingLabel ? ` · ${pendingLabel}` : ''}`
            : `${pendingLabel || 'Cambios por sincronizar'}`}
      </span>
    </div>
  )
}

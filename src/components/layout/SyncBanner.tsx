import { CloudOff, CloudUpload, RefreshCw, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error' | 'auth'

function SyncBannerContent({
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
  const { t } = useTranslation()
  if (state === 'idle' && pending === 0) return null
  if (state === 'syncing' && pending === 0) return null

  const offline = state === 'offline'
  const error = state === 'error' || state === 'auth'
  const syncing = state === 'syncing'

  if (error) {
    return (
      <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
        <TriangleAlert aria-hidden className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1">
          {message ?? t('sync.failed')}
          {pending > 0 ? ` · ${t('sync.pending', { count: pending })}` : ''}
        </span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="touch-target rounded-md border border-current/30 px-2.5 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t('common.retry')}
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'mb-4 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        offline
          ? 'border-border bg-secondary/60 text-muted-foreground'
          : 'border-primary/15 bg-primary/8 text-primary',
      )}
    >
      {offline ? (
        <CloudOff aria-hidden className="h-3.5 w-3.5 shrink-0" />
      ) : syncing ? (
        <RefreshCw aria-hidden className="h-3.5 w-3.5 shrink-0 motion-safe:animate-spin" />
      ) : (
        <CloudUpload aria-hidden className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>
        {offline
          ? pending
            ? t('sync.offlinePending', { count: pending })
            : t('sync.offline')
          : syncing
            ? pending
              ? t('sync.syncingPending', { count: pending })
              : t('sync.syncing')
            : t('sync.pending', { count: pending })}
      </span>
    </div>
  )
}

/** Always-mounted live region so state changes are announced. */
export function SyncBanner(props: {
  state: SyncState
  pending: number
  message?: string
  onRetry?: () => void
}) {
  return (
    <div role="status" aria-live="polite">
      <SyncBannerContent {...props} />
    </div>
  )
}

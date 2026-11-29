import { useSyncStore } from '../../sync/status'
import { usePendingCount } from '../../sync/useSync'
import { syncNow } from '../../sync/engine'
import { SyncBanner } from './SyncBanner'

export function SyncStatus() {
  const state = useSyncStore((store) => store.state)
  const error = useSyncStore((store) => store.error)
  const pending = usePendingCount()

  return (
    <SyncBanner
      state={state}
      pending={pending}
      message={state === 'error' || state === 'auth' ? (error ?? undefined) : undefined}
      onRetry={() => {
        void syncNow('retry')
      }}
    />
  )
}

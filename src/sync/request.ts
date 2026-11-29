let timer: ReturnType<typeof setTimeout> | null = null

/**
 * Debounced sync request used by local writes. It dynamically imports the
 * engine so repositories do not create a static cycle with the sync layer.
 */
export function requestSync(reason = 'mutation'): void {
  if (typeof window === 'undefined') return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    void import('./engine').then((module) => module.syncNow(reason))
  }, 700)
}

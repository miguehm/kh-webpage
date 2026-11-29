import { Capacitor } from '@capacitor/core'
import {
  BackgroundTask,
  BackgroundTaskResult,
  BackgroundTaskStatus,
  NativeBackgroundTask,
} from '@capgo/capacitor-background-task'
import { notifyBackgroundSync } from './notifications'

const native = Capacitor.isNativePlatform()
const TASK_NAME = 'kh-sync'

/**
 * Android runs this through WorkManager (15 min minimum, best effort). Web
 * relies on the service worker and the online/visibility triggers.
 */
export function setupBackgroundSync(): void {
  if (!native) return

  BackgroundTask.defineTask(TASK_NAME, async () => {
    try {
      const { syncNow } = await import('../sync/engine')
      const outcome = await syncNow('background')
      if (outcome?.ok && outcome.pushed > 0) {
        await notifyBackgroundSync({ pushed: outcome.pushed, failed: false })
      } else if (outcome && !outcome.ok && !outcome.offline) {
        await notifyBackgroundSync({ pushed: 0, failed: true })
      }
      return BackgroundTaskResult.Success
    } catch {
      return BackgroundTaskResult.Failed
    }
  })

  void (async () => {
    try {
      const status = await NativeBackgroundTask.getStatus()
      if (status.status !== BackgroundTaskStatus.Available) return
      await BackgroundTask.registerTaskAsync(TASK_NAME, {
        minimumInterval: 30,
        requiresNetwork: true,
      })
    } catch {
      // Background execution is best effort; the app still syncs on resume.
    }
  })()
}

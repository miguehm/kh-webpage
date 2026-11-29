import { Capacitor } from '@capacitor/core'
import {
  BackgroundTask,
  BackgroundTaskResult,
  BackgroundTaskStatus,
  NativeBackgroundTask,
} from '@capgo/capacitor-background-task'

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
      await syncNow('background')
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

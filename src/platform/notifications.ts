import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import i18n from '../i18n'

export const SYNC_NOTIFICATION_KEY = 'kh.notify.sync'
export const SYNC_CHANNEL_ID = 'kh-sync'

const native = Capacitor.isNativePlatform()

export function syncNotificationsEnabled(): boolean {
  try {
    return localStorage.getItem(SYNC_NOTIFICATION_KEY) === '1'
  } catch {
    return false
  }
}

export function setSyncNotificationsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SYNC_NOTIFICATION_KEY, enabled ? '1' : '0')
  } catch {
    // ignore
  }
}

export async function configureSyncChannel(): Promise<void> {
  if (!native || Capacitor.getPlatform() !== 'android') return
  try {
    await LocalNotifications.createChannel({
      id: SYNC_CHANNEL_ID,
      name: i18n.t('notifications.channelName'),
      description: i18n.t('notifications.channelDescription'),
      importance: 2,
      visibility: 1,
      sound: undefined,
      vibration: false,
      lights: false,
    })
  } catch {
    // Channel creation is best effort.
  }
}

export async function requestSyncNotificationPermission(): Promise<boolean> {
  if (!native) return false
  try {
    const current = await LocalNotifications.checkPermissions()
    if (current.display === 'granted') return true
    const requested = await LocalNotifications.requestPermissions()
    return requested.display === 'granted'
  } catch {
    return false
  }
}

export async function notifyBackgroundSync({
  pushed,
  failed,
}: {
  pushed: number
  failed: boolean
}): Promise<void> {
  if (!native || !syncNotificationsEnabled()) return
  try {
    await configureSyncChannel()
    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Date.now() % 2147483647),
          title: 'Kh',
          body: failed
            ? i18n.t('notifications.failed')
            : i18n.t('notifications.synced', { count: pushed }),
          channelId: SYNC_CHANNEL_ID,
          silent: true,
        },
      ],
    })
  } catch {
    // Do not surface notification failures in the UI.
  }
}

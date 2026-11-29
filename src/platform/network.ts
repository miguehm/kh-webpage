import { Capacitor } from '@capacitor/core'
import { Network } from '@capacitor/network'

const native = Capacitor.isNativePlatform()

export async function isOnline(): Promise<boolean> {
  if (native) {
    try {
      const status = await Network.getStatus()
      return status.connected
    } catch {
      return true
    }
  }
  if (typeof navigator === 'undefined') return true
  return navigator.onLine !== false
}

export function onNetworkChange(callback: (online: boolean) => void): () => void {
  if (native) {
    let remove: (() => void) | null = null
    void Network.addListener('networkStatusChange', (status) => {
      callback(status.connected)
    }).then((handle) => {
      remove = () => {
        void handle.remove()
      }
    })
    return () => remove?.()
  }
  const online = () => callback(true)
  const offline = () => callback(false)
  window.addEventListener('online', online)
  window.addEventListener('offline', offline)
  return () => {
    window.removeEventListener('online', online)
    window.removeEventListener('offline', offline)
  }
}

import { Capacitor } from '@capacitor/core'
import { SecureStorage } from '@aparajita/capacitor-secure-storage'

export interface Credentials {
  baseUrl: string
  apiKey: string
}

const BASE_URL_KEY = 'kh.baseUrl'
const API_KEY_KEY = 'kh.apiKey'
const native = Capacitor.isNativePlatform()

async function nativeGet(key: string): Promise<string> {
  try {
    const value = await SecureStorage.get(key)
    return typeof value === 'string' ? value : ''
  } catch {
    return ''
  }
}

/**
 * Web: localStorage (the service worker and the app share it).
 * Android: Keystore-backed secure storage through the Capacitor plugin.
 */
export async function readCredentials(): Promise<Credentials> {
  if (native) {
    return {
      baseUrl: await nativeGet(BASE_URL_KEY),
      apiKey: await nativeGet(API_KEY_KEY),
    }
  }
  try {
    return {
      baseUrl: localStorage.getItem(BASE_URL_KEY) ?? '',
      apiKey: localStorage.getItem(API_KEY_KEY) ?? '',
    }
  } catch {
    return { baseUrl: '', apiKey: '' }
  }
}

export async function writeCredentials(credentials: Credentials): Promise<void> {
  if (native) {
    await Promise.all([
      SecureStorage.set(BASE_URL_KEY, credentials.baseUrl),
      SecureStorage.set(API_KEY_KEY, credentials.apiKey),
    ])
    return
  }
  try {
    localStorage.setItem(BASE_URL_KEY, credentials.baseUrl)
    localStorage.setItem(API_KEY_KEY, credentials.apiKey)
  } catch {
    // Storage can be unavailable in private modes; the session stays in memory.
  }
}

export async function clearCredentials(): Promise<void> {
  if (native) {
    await Promise.all([
      SecureStorage.remove(BASE_URL_KEY),
      SecureStorage.remove(API_KEY_KEY),
    ])
    return
  }
  try {
    localStorage.removeItem(BASE_URL_KEY)
    localStorage.removeItem(API_KEY_KEY)
  } catch {
    // ignore
  }
}

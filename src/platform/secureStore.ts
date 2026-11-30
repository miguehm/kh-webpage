import { Capacitor } from '@capacitor/core'
import { SecureStorage } from '@aparajita/capacitor-secure-storage'

export interface StoredAuth {
  baseUrl: string
  refreshToken: string
  username: string
}

const BASE_URL_KEY = 'kh.baseUrl'
const REFRESH_TOKEN_KEY = 'kh.auth.refreshToken'
const USERNAME_KEY = 'kh.auth.username'
const LEGACY_API_KEY = 'kh.apiKey'
const native = Capacitor.isNativePlatform()

async function nativeGet(key: string): Promise<string> {
  try {
    const value = await SecureStorage.get(key)
    return typeof value === 'string' ? value : ''
  } catch {
    return ''
  }
}

async function nativeSet(key: string, value: string): Promise<void> {
  await SecureStorage.set(key, value)
}

async function nativeRemove(key: string): Promise<void> {
  try {
    await SecureStorage.remove(key)
  } catch {
    // Removing a missing key is not an error.
  }
}

function webGet(key: string): string {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function webSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable in private modes; the session stays in memory.
  }
}

function webRemove(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

/**
 * Web: localStorage. Android: Keystore-backed secure storage through the
 * Capacitor plugin. The access token is intentionally never persisted.
 */
export async function readAuth(): Promise<StoredAuth> {
  if (native) {
    return {
      baseUrl: await nativeGet(BASE_URL_KEY),
      refreshToken: await nativeGet(REFRESH_TOKEN_KEY),
      username: await nativeGet(USERNAME_KEY),
    }
  }
  return {
    baseUrl: webGet(BASE_URL_KEY),
    refreshToken: webGet(REFRESH_TOKEN_KEY),
    username: webGet(USERNAME_KEY),
  }
}

export async function writeAuth(auth: StoredAuth): Promise<void> {
  if (native) {
    await Promise.all([
      nativeSet(BASE_URL_KEY, auth.baseUrl),
      nativeSet(REFRESH_TOKEN_KEY, auth.refreshToken),
      nativeSet(USERNAME_KEY, auth.username),
    ])
    return
  }
  webSet(BASE_URL_KEY, auth.baseUrl)
  webSet(REFRESH_TOKEN_KEY, auth.refreshToken)
  webSet(USERNAME_KEY, auth.username)
}

export async function writeBaseUrl(baseUrl: string): Promise<void> {
  if (native) {
    await nativeSet(BASE_URL_KEY, baseUrl)
    return
  }
  webSet(BASE_URL_KEY, baseUrl)
}

/** Remove the session but keep the server URL. */
export async function clearStoredSession(): Promise<void> {
  if (native) {
    await Promise.all([
      nativeRemove(REFRESH_TOKEN_KEY),
      nativeRemove(USERNAME_KEY),
    ])
    return
  }
  webRemove(REFRESH_TOKEN_KEY)
  webRemove(USERNAME_KEY)
}

export async function clearAllAuth(): Promise<void> {
  if (native) {
    await Promise.all([
      nativeRemove(BASE_URL_KEY),
      nativeRemove(REFRESH_TOKEN_KEY),
      nativeRemove(USERNAME_KEY),
      nativeRemove(LEGACY_API_KEY),
    ])
    return
  }
  webRemove(BASE_URL_KEY)
  webRemove(REFRESH_TOKEN_KEY)
  webRemove(USERNAME_KEY)
  webRemove(LEGACY_API_KEY)
}

/** Remove the old hnmd API key from installations migrating to JWT. */
export async function removeLegacyApiKey(): Promise<void> {
  if (native) {
    await nativeRemove(LEGACY_API_KEY)
    return
  }
  webRemove(LEGACY_API_KEY)
}

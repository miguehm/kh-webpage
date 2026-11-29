export interface Credentials {
  baseUrl: string
  apiKey: string
}

const BASE_URL_KEY = 'kh.baseUrl'
const API_KEY_KEY = 'kh.apiKey'

/**
 * Web adapter. The API key lives in localStorage so the service worker and the
 * app share it; the Android build swaps this module for Capacitor secure
 * storage. Keep the key out of logs and never put it in a URL.
 */
export async function readCredentials(): Promise<Credentials> {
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
  try {
    localStorage.setItem(BASE_URL_KEY, credentials.baseUrl)
    localStorage.setItem(API_KEY_KEY, credentials.apiKey)
  } catch {
    // Storage can be unavailable in private modes; the session stays in memory.
  }
}

export async function clearCredentials(): Promise<void> {
  try {
    localStorage.removeItem(BASE_URL_KEY)
    localStorage.removeItem(API_KEY_KEY)
  } catch {
    // ignore
  }
}

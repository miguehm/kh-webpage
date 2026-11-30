import { create } from 'zustand'
import { getStatus } from '../api/client'
import { DEFAULT_BASE_URL, normalizeBaseUrl, setApiConfig } from '../api/config'
import { ApiError, errorMessage } from '../api/errors'
import i18n from '../i18n'
import {
  clearCredentials,
  readCredentials,
  writeCredentials,
} from '../platform/secureStore'

export interface BackendInfo {
  version: string
  authEnabled: boolean
  ready: boolean
  todoCount: number
  shoppingCount: number
  serverTime: string
  lastRefreshError?: string | null
}

interface AuthState {
  hydrated: boolean
  baseUrl: string
  apiKey: string
  status: 'unknown' | 'checking' | 'ready' | 'error'
  error: string | null
  offline: boolean
  backend: BackendInfo | null
  hydrate: () => Promise<void>
  save: (baseUrl: string, apiKey: string) => Promise<boolean>
  validate: () => Promise<boolean>
  clear: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  hydrated: false,
  baseUrl: DEFAULT_BASE_URL,
  apiKey: '',
  status: 'unknown',
  error: null,
  offline: false,
  backend: null,

  hydrate: async () => {
    const stored = await readCredentials()
    const baseUrl = normalizeBaseUrl(stored.baseUrl || DEFAULT_BASE_URL)
    const apiKey = stored.apiKey
    setApiConfig({ baseUrl, apiKey })
    set({
      hydrated: true,
      baseUrl,
      apiKey,
      status: apiKey ? 'ready' : 'unknown',
    })
    if (apiKey) {
      void get().validate()
    }
  },

  save: async (baseUrlInput, apiKeyInput) => {
    const baseUrl = normalizeBaseUrl(baseUrlInput || DEFAULT_BASE_URL)
    const apiKey = apiKeyInput.trim()
    setApiConfig({ baseUrl, apiKey })
    try {
      await writeCredentials({ baseUrl, apiKey })
    } catch {
      set({ status: 'error', error: i18n.t('auth.storageFailed') })
      return false
    }
    set({ baseUrl, apiKey, error: null, status: 'checking' })
    return get().validate()
  },

  validate: async () => {
    const { apiKey } = get()
    if (!apiKey) {
      set({ status: 'error', error: i18n.t('auth.missingKey') })
      return false
    }
    set({ status: 'checking', error: null })
    try {
      const status = await getStatus()
      set({
        status: 'ready',
        offline: false,
        error: null,
        backend: {
          version: status.version,
          authEnabled: status.auth_enabled,
          ready: status.ready,
          todoCount: status.todo_count,
          shoppingCount: status.shopping_item_count,
          serverTime: status.server_time,
          lastRefreshError: status.last_refresh_error,
        },
      })
      return true
    } catch (error) {
      if (error instanceof ApiError && error.isAuth) {
        set({
          status: 'error',
          offline: false,
          error:
            error.code === 'missing_api_key'
              ? i18n.t('auth.missingKey')
              : i18n.t('auth.invalidKey'),
        })
        return false
      }
      if (error instanceof ApiError && error.isOffline) {
        set({ status: 'ready', offline: true, error: null })
        return true
      }
      set({ status: 'error', offline: false, error: errorMessage(error) })
      return false
    }
  },

  clear: async () => {
    try {
      await clearCredentials()
    } catch {
      // Local state is still cleared below.
    }
    setApiConfig({ baseUrl: DEFAULT_BASE_URL, apiKey: '' })
    set({
      baseUrl: DEFAULT_BASE_URL,
      apiKey: '',
      status: 'unknown',
      error: null,
      offline: false,
      backend: null,
    })
  },
}))

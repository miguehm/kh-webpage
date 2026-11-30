import { Capacitor } from '@capacitor/core'
import { create } from 'zustand'
import {
  getAuthConfig,
  getMe,
  loginRequest,
  logoutAllRequest,
  logoutRequest,
} from '../api/auth'
import { getStatus } from '../api/client'
import { DEFAULT_BASE_URL, normalizeBaseUrl, setApiConfig } from '../api/config'
import { ApiError, errorMessage } from '../api/errors'
import i18n from '../i18n'
import type { AuthConfigResponse } from '../domain/types'
import {
  clearAllAuth,
  clearStoredSession,
  readAuth,
  removeLegacyApiKey,
  writeBaseUrl,
} from '../platform/secureStore'
import {
  clearSessionTokens,
  getRefreshToken,
  refreshAccessToken,
  saveSession,
  setAuthLostHandler,
  setRefreshToken,
  setSessionUsername,
} from './session'

export interface BackendInfo {
  version: string
  authEnabled: boolean
  ready: boolean
  todoCount: number
  shoppingCount: number
  serverTime: string
  lastRefreshError?: string | null
}

export type AuthStatus =
  | 'unknown'
  | 'checking'
  | 'authenticated'
  | 'unauthenticated'
  | 'error'

interface AuthState {
  hydrated: boolean
  baseUrl: string
  username: string
  authEnabled: boolean
  methods: string[]
  deviceTokens: boolean
  status: AuthStatus
  error: string | null
  offline: boolean
  backend: BackendInfo | null
  hydrate: () => Promise<void>
  login: (baseUrl: string, username: string, password: string) => Promise<boolean>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
  validate: () => Promise<boolean>
  changeBaseUrl: (baseUrl: string) => Promise<boolean>
  clear: () => Promise<void>
  handleAuthLoss: (message?: string) => void
}

async function setBackendInfo(set: (patch: Partial<AuthState>) => void): Promise<boolean> {
  try {
    const status = await getStatus()
    set({
      status: 'authenticated',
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
    if (error instanceof ApiError && error.status === 401) {
      await clearSessionTokens()
      set({
        status: 'unauthenticated',
        username: '',
        backend: null,
        error: i18n.t('auth.sessionExpired'),
      })
      return false
    }
    if (error instanceof ApiError && error.isOffline) {
      set({ offline: true })
      return false
    }
    set({ error: errorMessage(error) })
    return false
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  hydrated: false,
  baseUrl: DEFAULT_BASE_URL,
  username: '',
  authEnabled: true,
  methods: [],
  deviceTokens: false,
  status: 'unknown',
  error: null,
  offline: false,
  backend: null,

  hydrate: async () => {
    const stored = await readAuth()
    await removeLegacyApiKey()
    const baseUrl = normalizeBaseUrl(stored.baseUrl || DEFAULT_BASE_URL)
    setApiConfig({ baseUrl, accessToken: '' })
    setRefreshToken(stored.refreshToken)
    setSessionUsername(stored.username)
    set({
      baseUrl,
      username: stored.username,
      hydrated: false,
      error: null,
      offline: false,
    })

    let config: AuthConfigResponse
    try {
      config = await getAuthConfig()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        set({
          hydrated: true,
          authEnabled: true,
          status: 'error',
          error: i18n.t('auth.serverUnsupported'),
        })
        return
      }
      if (stored.refreshToken) {
        set({
          hydrated: true,
          authEnabled: true,
          status: 'authenticated',
          offline: true,
        })
      } else {
        set({
          hydrated: true,
          authEnabled: true,
          status: 'unauthenticated',
          error: errorMessage(error),
        })
      }
      return
    }

    set({
      authEnabled: config.auth_enabled,
      methods: config.methods,
      deviceTokens: config.device_tokens,
    })

    if (!config.auth_enabled) {
      await clearSessionTokens()
      set({
        hydrated: true,
        status: 'authenticated',
        username: '',
        backend: null,
      })
      await setBackendInfo(set)
      return
    }

    if (!config.methods.includes('jwt')) {
      set({
        hydrated: true,
        status: 'error',
        error: i18n.t('auth.serverUnsupported'),
      })
      return
    }

    if (!stored.refreshToken) {
      set({ hydrated: true, status: 'unauthenticated' })
      return
    }

    try {
      await refreshAccessToken()
      const me = await getMe()
      set({
        hydrated: true,
        username: me.username,
        status: 'authenticated',
        offline: false,
        error: null,
      })
      setSessionUsername(me.username)
      await setBackendInfo(set)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await clearSessionTokens()
        set({
          hydrated: true,
          username: '',
          status: 'unauthenticated',
          error: i18n.t('auth.sessionExpired'),
        })
        return
      }
      set({
        hydrated: true,
        status: 'authenticated',
        offline: true,
      })
    }
  },

  login: async (baseUrlInput, usernameInput, password) => {
    const baseUrl = normalizeBaseUrl(baseUrlInput || DEFAULT_BASE_URL)
    const username = usernameInput.trim()
    setApiConfig({ baseUrl, accessToken: '' })
    set({
      baseUrl,
      status: 'checking',
      error: null,
      offline: false,
      backend: null,
    })

    try {
      const config = await getAuthConfig()
      set({
        authEnabled: config.auth_enabled,
        methods: config.methods,
        deviceTokens: config.device_tokens,
      })
      if (!config.auth_enabled) {
        await clearSessionTokens()
        await writeBaseUrl(baseUrl)
        set({ status: 'authenticated', hydrated: true, username: '' })
        await setBackendInfo(set)
        return true
      }
      if (!config.methods.includes('jwt')) {
        set({
          status: 'error',
          error: i18n.t('auth.serverUnsupported'),
        })
        return false
      }

      const result = await loginRequest(
        username,
        password,
        Capacitor.isNativePlatform() ? 'capacitor' : 'web',
      )
      const name = result.user?.username ?? username
      await saveSession({
        accessToken: result.access_token,
        refreshToken: result.refresh_token ?? '',
        username: name,
      })
      set({
        hydrated: true,
        baseUrl,
        username: name,
        status: 'authenticated',
        offline: false,
        error: null,
      })
      await setBackendInfo(set)
      return get().status === 'authenticated'
    } catch (error) {
      if (error instanceof ApiError && error.code === 'invalid_credentials') {
        set({
          status: 'unauthenticated',
          error: i18n.t('auth.invalidCredentials'),
        })
      } else if (error instanceof ApiError && error.code === 'rate_limited') {
        set({
          status: 'unauthenticated',
          error: i18n.t('auth.rateLimited'),
        })
      } else if (error instanceof ApiError && error.status === 404) {
        set({
          status: 'error',
          error: i18n.t('auth.serverUnsupported'),
        })
      } else {
        set({ status: 'unauthenticated', error: errorMessage(error) })
      }
      return false
    }
  },

  logout: async () => {
    const token = getRefreshToken()
    try {
      await logoutRequest(token)
    } catch {
      // Local logout must succeed even if the server is unreachable.
    }
    await clearSessionTokens()
    set({
      username: '',
      status: 'unauthenticated',
      backend: null,
      error: null,
      offline: false,
    })
  },

  logoutAll: async () => {
    try {
      await logoutAllRequest()
    } catch {
      // Clear local state anyway.
    }
    await clearSessionTokens()
    set({
      username: '',
      status: 'unauthenticated',
      backend: null,
      error: null,
      offline: false,
    })
  },

  validate: async () => {
    if (!get().authEnabled) {
      return setBackendInfo(set)
    }
    if (get().status !== 'authenticated') return false
    return setBackendInfo(set)
  },

  changeBaseUrl: async (baseUrlInput) => {
    const baseUrl = normalizeBaseUrl(baseUrlInput || DEFAULT_BASE_URL)
    await writeBaseUrl(baseUrl)
    await clearSessionTokens()
    setApiConfig({ baseUrl, accessToken: '' })
    set({
      baseUrl,
      username: '',
      backend: null,
      error: null,
      offline: false,
      status: 'checking',
    })
    await get().hydrate()
    return get().status === 'authenticated'
  },

  clear: async () => {
    await clearStoredSession()
    await clearAllAuth()
    setApiConfig({ baseUrl: DEFAULT_BASE_URL, accessToken: '' })
    set({
      hydrated: false,
      baseUrl: DEFAULT_BASE_URL,
      username: '',
      authEnabled: true,
      methods: [],
      deviceTokens: false,
      status: 'unknown',
      error: null,
      offline: false,
      backend: null,
    })
    await get().hydrate()
  },

  handleAuthLoss: (message) => {
    void clearSessionTokens()
    set({
      username: '',
      status: 'unauthenticated',
      backend: null,
      offline: false,
      error: message ?? i18n.t('auth.sessionExpired'),
    })
  },
}))

setAuthLostHandler(() => {
  useAuthStore.setState({
    username: '',
    status: 'unauthenticated',
    backend: null,
    offline: false,
    error: i18n.t('auth.sessionExpired'),
  })
})

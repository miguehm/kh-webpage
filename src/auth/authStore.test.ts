import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setApiConfig } from '../api/config'
import type { StatusResponse } from '../domain/types'
import { useAuthStore } from './authStore'

const baseUrl = 'https://hnmd.test/v1'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function statusBody(): StatusResponse {
  return {
    schema_version: 1,
    version: '1.10.0',
    auth_enabled: true,
    ready: true,
    todo_count: 3,
    shopping_item_count: 2,
    server_time: '2026-11-30T00:00:00Z',
  }
}

const authConfig = {
  auth_enabled: true,
  methods: ['jwt'],
  device_tokens: true,
}

function tokenPair(refresh = 'refresh-1') {
  return {
    access_token: 'access-1',
    token_type: 'Bearer',
    expires_in: 3600,
    refresh_token: refresh,
    refresh_expires_in: 604800,
    user: { username: 'migue' },
  }
}

describe('auth store', () => {
  beforeEach(() => {
    localStorage.clear()
    setApiConfig({ baseUrl, accessToken: '' })
    useAuthStore.setState({
      hydrated: false,
      baseUrl,
      username: '',
      authEnabled: true,
      methods: [],
      deviceTokens: false,
      status: 'unknown',
      error: null,
      offline: false,
      backend: null,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('logs in, stores the refresh token and loads backend info', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/config')) return json(authConfig)
      if (url.endsWith('/auth/login')) return json(tokenPair())
      if (url.endsWith('/status')) return json(statusBody())
      return json({ error: 'not_found', message: 'not found' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    const ok = await useAuthStore.getState().login(baseUrl, 'migue', 'secret password')
    expect(ok).toBe(true)
    const state = useAuthStore.getState()
    expect(state.status).toBe('authenticated')
    expect(state.username).toBe('migue')
    expect(state.deviceTokens).toBe(true)
    expect(state.backend?.todoCount).toBe(3)
    expect(localStorage.getItem('kh.auth.refreshToken')).toBe('refresh-1')
    expect(localStorage.getItem('kh.apiKey')).toBeNull()
  })

  it('restores a session from the stored refresh token', async () => {
    localStorage.setItem('kh.baseUrl', baseUrl)
    localStorage.setItem('kh.auth.refreshToken', 'refresh-1')
    localStorage.setItem('kh.auth.username', 'migue')
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/config')) return json(authConfig)
      if (url.endsWith('/auth/refresh')) return json(tokenPair('refresh-2'))
      if (url.endsWith('/auth/me')) {
        return json({
          username: 'migue',
          token_use: 'access',
          session_id: 's_1',
          expires_at: '2026-11-30T01:00:00Z',
        })
      }
      if (url.endsWith('/status')) return json(statusBody())
      return json({ error: 'not_found', message: 'not found' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    await useAuthStore.getState().hydrate()
    const state = useAuthStore.getState()
    expect(state.status).toBe('authenticated')
    expect(state.username).toBe('migue')
    expect(localStorage.getItem('kh.auth.refreshToken')).toBe('refresh-2')
  })

  it('clears local state on logout', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/config')) return json(authConfig)
      if (url.endsWith('/auth/login')) return json(tokenPair())
      if (url.endsWith('/status')) return json(statusBody())
      if (url.endsWith('/auth/logout')) return new Response(null, { status: 204 })
      return json({ error: 'not_found', message: 'not found' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    await useAuthStore.getState().login(baseUrl, 'migue', 'secret password')
    await useAuthStore.getState().logout()
    const state = useAuthStore.getState()
    expect(state.status).toBe('unauthenticated')
    expect(state.username).toBe('')
    expect(localStorage.getItem('kh.auth.refreshToken')).toBeNull()
  })
})

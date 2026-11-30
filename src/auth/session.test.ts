import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setApiConfig } from '../api/config'
import { ApiError } from '../api/errors'
import type { StatusResponse } from '../domain/types'
import {
  clearSessionTokens,
  optionalAuthRequest,
  refreshAccessToken,
  setRefreshToken,
  setSessionUsername,
} from './session'

const baseUrl = 'https://hnmd.test/v1'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function authHeader(init?: RequestInit): string | null {
  return new Headers(init?.headers).get('Authorization')
}

function statusBody(): StatusResponse {
  return {
    schema_version: 1,
    version: '1.10.0',
    auth_enabled: true,
    ready: true,
    todo_count: 0,
    shopping_item_count: 0,
    server_time: '2026-11-30T00:00:00Z',
  }
}

describe('auth session', () => {
  beforeEach(async () => {
    localStorage.clear()
    setApiConfig({ baseUrl, accessToken: '' })
    await clearSessionTokens()
    setRefreshToken('refresh-1')
    setSessionUsername('migue')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('attaches the access token', async () => {
    setApiConfig({ baseUrl, accessToken: 'access-1' })
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(authHeader(init)).toBe('Bearer access-1')
      return json(statusBody())
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await optionalAuthRequest<StatusResponse>('/status')
    expect(result.data?.version).toBe('1.10.0')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('refreshes once on 401 and retries the request', async () => {
    setApiConfig({ baseUrl, accessToken: 'expired' })
    let statusCalls = 0
    let refreshCalls = 0
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1
        return json({
          access_token: 'access-2',
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: 'refresh-2',
          refresh_expires_in: 604800,
          user: { username: 'migue' },
        })
      }
      if (url.endsWith('/status')) {
        statusCalls += 1
        if (authHeader(init) === 'Bearer expired') {
          return json({ error: 'token_expired', message: 'expired' }, 401)
        }
        expect(authHeader(init)).toBe('Bearer access-2')
        return json(statusBody())
      }
      return json({ error: 'not_found', message: 'not found' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await optionalAuthRequest<StatusResponse>('/status')
    expect(result.data?.version).toBe('1.10.0')
    expect(statusCalls).toBe(2)
    expect(refreshCalls).toBe(1)
    expect(localStorage.getItem('kh.auth.refreshToken')).toBe('refresh-2')
  })

  it('shares one refresh across concurrent callers', async () => {
    let resolveRefresh: ((response: Response) => void) | null = null
    let refreshCalls = 0
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/auth/refresh')) {
        refreshCalls += 1
        return await new Promise<Response>((resolve) => {
          resolveRefresh = resolve
        })
      }
      return json({ error: 'not_found', message: 'not found' }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    const first = refreshAccessToken()
    const second = refreshAccessToken()
    await vi.waitFor(() => expect(resolveRefresh).not.toBeNull())
    resolveRefresh!(
      json({
        access_token: 'access-2',
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: 'refresh-2',
        refresh_expires_in: 604800,
      }),
    )

    await expect(first).resolves.toBe('access-2')
    await expect(second).resolves.toBe('access-2')
    expect(refreshCalls).toBe(1)
  })

  it('clears the session when refresh is rejected', async () => {
    setApiConfig({ baseUrl, accessToken: 'expired' })
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/auth/refresh')) {
        return json({ error: 'invalid_token', message: 'revoked' }, 401)
      }
      return json({ error: 'token_expired', message: 'expired' }, 401)
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(optionalAuthRequest('/status')).rejects.toBeInstanceOf(ApiError)
    expect(localStorage.getItem('kh.auth.refreshToken')).toBeNull()
  })
})

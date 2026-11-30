import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './errors'
import { getAuthConfig, loginRequest, logoutRequest } from './auth'
import { setApiConfig } from './config'

const baseUrl = 'https://hnmd.test/v1'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('auth API', () => {
  beforeEach(() => {
    localStorage.clear()
    setApiConfig({ baseUrl, accessToken: '' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads the public auth config', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe(`${baseUrl}/auth/config`)
      return json({ auth_enabled: true, methods: ['jwt'], device_tokens: true })
    })
    vi.stubGlobal('fetch', fetchMock)

    const config = await getAuthConfig()
    expect(config.methods).toEqual(['jwt'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('logs in with username, password and client', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(`${baseUrl}/auth/login`)
      expect(init?.method).toBe('POST')
      expect(JSON.parse(String(init?.body))).toEqual({
        username: 'migue',
        password: 'secret password',
        client: 'web',
      })
      return json({
        access_token: 'access',
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: 'refresh',
        refresh_expires_in: 604800,
        user: { username: 'migue' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await loginRequest('migue', 'secret password', 'web')
    expect(result.user?.username).toBe('migue')
    expect(result.refresh_token).toBe('refresh')
  })

  it('surfaces invalid credentials', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json({ error: 'invalid_credentials', message: 'Invalid username or password' }, 401),
      ),
    )

    await expect(loginRequest('migue', 'wrong', 'web')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'invalid_credentials',
      status: 401,
    } satisfies Partial<ApiError>)
  })

  it('does not call the server to log out without a refresh token', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await logoutRequest('')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

import i18n from '../i18n'
import { getAccessToken, getApiConfig, setAccessToken } from '../api/config'
import { rawRequest, type ApiResponse, type RawRequestOptions } from '../api/http'
import { ApiError } from '../api/errors'
import type { RefreshResponse } from '../domain/types'
import { clearStoredSession, writeAuth } from '../platform/secureStore'

let refreshToken = ''
let username = ''
let refreshPromise: Promise<string> | null = null
let authLostHandler: ((error: ApiError) => void) | null = null

export interface SessionTokens {
  accessToken: string
  refreshToken: string
  username: string
}

export function setAuthLostHandler(handler: (error: ApiError) => void): void {
  authLostHandler = handler
}

export function getRefreshToken(): string {
  return refreshToken
}

export function getSessionUsername(): string {
  return username
}

export function setRefreshToken(token: string): void {
  refreshToken = token
}

export function setSessionUsername(value: string): void {
  username = value
}

export async function saveSession(tokens: SessionTokens): Promise<void> {
  refreshToken = tokens.refreshToken
  username = tokens.username
  setAccessToken(tokens.accessToken)
  await writeAuth({
    baseUrl: getApiConfig().baseUrl,
    refreshToken: tokens.refreshToken,
    username: tokens.username,
  })
}

export async function clearSessionTokens(): Promise<void> {
  refreshToken = ''
  username = ''
  setAccessToken('')
  await clearStoredSession()
}

/**
 * Refresh the access token. Concurrent callers share one in-flight request so
 * a burst of 401s cannot rotate the refresh token multiple times.
 */
export async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise
  if (!refreshToken) {
    throw new ApiError(i18n.t('auth.sessionExpired'), {
      status: 401,
      code: 'invalid_token',
    })
  }

  refreshPromise = (async () => {
    const response = await rawRequest<RefreshResponse>('/auth/refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
      cache: 'no-store',
    })
    if (!response.data) {
      throw new ApiError(i18n.t('errors.unknown'))
    }
    refreshToken = response.data.refresh_token
    setAccessToken(response.data.access_token)
    if (response.data.user?.username) {
      username = response.data.user.username
    }
    await writeAuth({
      baseUrl: getApiConfig().baseUrl,
      refreshToken,
      username,
    })
    return response.data.access_token
  })()

  try {
    return await refreshPromise
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await clearSessionTokens()
      authLostHandler?.(error)
    }
    throw error
  } finally {
    refreshPromise = null
  }
}

function isAuthEndpoint(path: string): boolean {
  return (
    path === '/auth/login' ||
    path === '/auth/refresh' ||
    path === '/auth/logout'
  )
}

/**
 * Request with optional auth. It attaches the access token when available,
 * refreshes once on 401, and leaves unauthenticated requests untouched so
 * servers with auth disabled keep working.
 */
export async function optionalAuthRequest<T>(
  path: string,
  options: RawRequestOptions = {},
): Promise<ApiResponse<T>> {
  let access = getAccessToken()
  if (!access && refreshToken) {
    access = await refreshAccessToken()
  }

  try {
    return await rawRequest<T>(path, { ...options, token: access })
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error
    if (isAuthEndpoint(path) || !refreshToken) throw error

    const fresh = await refreshAccessToken()
    try {
      return await rawRequest<T>(path, { ...options, token: fresh })
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 401) {
        await clearSessionTokens()
        authLostHandler?.(retryError)
      }
      throw retryError
    }
  }
}

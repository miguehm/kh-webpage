import i18n from '../i18n'
import type {
  AuthConfigResponse,
  DeviceListResponse,
  DeviceTokenResponse,
  LoginResponse,
  MeResponse,
} from '../domain/types'
import { ApiError } from './errors'
import { rawRequest } from './http'
import { optionalAuthRequest } from '../auth/session'

export async function getAuthConfig(): Promise<AuthConfigResponse> {
  const response = await rawRequest<AuthConfigResponse>('/auth/config', {
    cache: 'no-store',
  })
  if (!response.data) throw new ApiError(i18n.t('errors.unknown'))
  return response.data
}

export async function loginRequest(
  username: string,
  password: string,
  client: string,
): Promise<LoginResponse> {
  const response = await rawRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { username, password, client },
    cache: 'no-store',
  })
  if (!response.data?.access_token) {
    throw new ApiError(i18n.t('auth.invalidCredentials'), {
      status: 401,
      code: 'invalid_credentials',
    })
  }
  return response.data
}

export async function logoutRequest(refreshToken: string): Promise<void> {
  if (!refreshToken) return
  await rawRequest<null>('/auth/logout', {
    method: 'POST',
    body: { refresh_token: refreshToken },
    cache: 'no-store',
  })
}

export async function logoutAllRequest(): Promise<void> {
  await optionalAuthRequest<null>('/auth/logout-all', { method: 'POST' })
}

export async function getMe(): Promise<MeResponse> {
  const response = await optionalAuthRequest<MeResponse>('/auth/me')
  if (!response.data) throw new ApiError(i18n.t('errors.unknown'))
  return response.data
}

export async function listDevices(): Promise<DeviceListResponse> {
  const response = await optionalAuthRequest<DeviceListResponse>('/auth/devices')
  if (!response.data) throw new ApiError(i18n.t('errors.unknown'))
  return response.data
}

export async function createDevice(
  name: string,
  client = 'kindle',
): Promise<DeviceTokenResponse> {
  const response = await optionalAuthRequest<DeviceTokenResponse>('/auth/devices', {
    method: 'POST',
    body: { name, client },
  })
  if (!response.data) throw new ApiError(i18n.t('errors.unknown'))
  return response.data
}

export async function revokeDevice(id: string): Promise<void> {
  await optionalAuthRequest<null>(`/auth/devices/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

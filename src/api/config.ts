export const DEFAULT_BASE_URL =
  (import.meta.env.VITE_DEFAULT_BASE_URL as string | undefined) ||
  'https://hnmd.miguehm.com/v1'

export interface ApiConfig {
  baseUrl: string
  accessToken: string
  deviceId: string
}

function readDeviceId(): string {
  if (typeof localStorage !== 'undefined') {
    const existing = localStorage.getItem('kh.deviceId')
    if (existing) return existing
    const generated =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `dev-${Math.random().toString(36).slice(2, 12)}`
    localStorage.setItem('kh.deviceId', generated)
    return generated
  }
  return `dev-${Math.random().toString(36).slice(2, 12)}`
}

export function normalizeBaseUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return DEFAULT_BASE_URL
  try {
    const url = new URL(trimmed)
    url.hash = ''
    url.search = ''
    let path = url.pathname.replace(/\/+$/, '')
    if (!path || path === '') path = '/v1'
    if (!path.endsWith('/v1')) path = `${path}/v1`
    url.pathname = path
    return url.toString().replace(/\/$/, '')
  } catch {
    return trimmed.replace(/\/+$/, '')
  }
}

let config: ApiConfig = {
  baseUrl: DEFAULT_BASE_URL,
  accessToken: '',
  deviceId: readDeviceId(),
}

export function getApiConfig(): ApiConfig {
  return config
}

export function setApiConfig(patch: Partial<ApiConfig>): ApiConfig {
  config = {
    ...config,
    ...patch,
    baseUrl:
      patch.baseUrl !== undefined && patch.baseUrl !== config.baseUrl
        ? normalizeBaseUrl(patch.baseUrl)
        : config.baseUrl,
  }
  return config
}

export function getAccessToken(): string {
  return config.accessToken
}

export function setAccessToken(token: string): void {
  config = { ...config, accessToken: token }
}

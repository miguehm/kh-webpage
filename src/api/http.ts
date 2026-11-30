import i18n from '../i18n'
import { getApiConfig } from './config'
import { ApiError } from './errors'

export interface ApiResponse<T> {
  data: T | null
  notModified: boolean
  etag: string | null
  lastModified: string | null
  requestId: string | null
  status: number
}

export interface ListResult<T> {
  data: T | null
  notModified: boolean
  etag: string | null
  lastModified: string | null
}

export interface RawRequestOptions {
  method?: string
  body?: unknown
  headers?: Record<string, string>
  etag?: string | null
  ifMatch?: string | null
  timeoutMs?: number
  signal?: AbortSignal
  token?: string | null
  cache?: RequestCache
}

interface ErrorBody {
  error?: string
  message?: string
  field?: string | null
  item_id?: string | null
  task_id?: string | null
  shopping_item_id?: string | null
  current_revision?: number | null
  retry_after_seconds?: number | null
}

function newRequestId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `kh-${Math.random().toString(36).slice(2, 14)}`
  }
}

/**
 * Low-level JSON request. It never refreshes tokens; auth/session.ts wraps it
 * with the access token and the single-flight refresh logic.
 */
export async function rawRequest<T>(
  path: string,
  options: RawRequestOptions = {},
): Promise<ApiResponse<T>> {
  const { baseUrl } = getApiConfig()
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? 15_000,
  )
  const onAbort = () => controller.abort()
  options.signal?.addEventListener('abort', onAbort, { once: true })

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Request-ID': newRequestId(),
  }
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.etag) headers['If-None-Match'] = options.etag
  if (options.ifMatch) headers['If-Match'] = options.ifMatch
  if (options.headers) Object.assign(headers, options.headers)

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      cache: options.cache,
    })
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError(i18n.t('errors.timeout'), { code: 'timeout' })
    }
    throw new ApiError(i18n.t('errors.network_error'), { code: 'network_error' })
  } finally {
    globalThis.clearTimeout(timeout)
    options.signal?.removeEventListener('abort', onAbort)
  }

  const etag = response.headers.get('ETag')
  const lastModified = response.headers.get('Last-Modified')
  const requestId = response.headers.get('X-Request-ID')

  if (response.status === 304) {
    return {
      data: null,
      notModified: true,
      etag,
      lastModified,
      requestId,
      status: response.status,
    }
  }

  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }
  }

  if (!response.ok) {
    const errorBody = body as ErrorBody | null
    throw new ApiError(errorBody?.message ?? i18n.t('errors.unknown'), {
      status: response.status,
      code: errorBody?.error ?? 'internal_error',
      field: errorBody?.field,
      itemId: errorBody?.item_id,
      taskId: errorBody?.task_id,
      shoppingItemId: errorBody?.shopping_item_id,
      currentRevision: errorBody?.current_revision,
      retryAfterSeconds: errorBody?.retry_after_seconds,
    })
  }

  return {
    data: (body as T) ?? null,
    notModified: false,
    etag,
    lastModified,
    requestId,
    status: response.status,
  }
}

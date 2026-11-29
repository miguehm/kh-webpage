import { deviceTimeZone } from '../domain/dates'
import type {
  BulkCreateShoppingResponse,
  BulkPurchasedResponse,
  ClearPurchasedResponse,
  CreateShoppingItemInput,
  CreateTodoInput,
  ShoppingIndexResponse,
  ShoppingItem,
  StatusResponse,
  Todo,
  TodoIndexResponse,
  UpdateShoppingItemInput,
  UpdateTodoInput,
} from '../domain/types'
import { getApiConfig } from './config'
import { ApiError } from './errors'

export interface ApiResponse<T> {
  data: T | null
  notModified: boolean
  etag: string | null
  lastModified: string | null
  requestId: string | null
}

export interface ListResult<T> {
  data: T | null
  notModified: boolean
  etag: string | null
  lastModified: string | null
}

interface RequestOptions {
  method?: string
  body?: unknown
  etag?: string | null
  ifMatch?: string | null
  timeoutMs?: number
  signal?: AbortSignal
}

function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue
    query.set(key, String(value))
  }
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

function newRequestId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `kh-${Math.random().toString(36).slice(2, 14)}`
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { baseUrl, apiKey } = getApiConfig()
  if (!apiKey) {
    throw new ApiError('Falta la API key', { code: 'missing_api_key' })
  }

  const controller = new AbortController()
  const timeout = window.setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? 15_000,
  )
  const onAbort = () => controller.abort()
  options.signal?.addEventListener('abort', onAbort, { once: true })

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${apiKey}`,
    'X-Request-ID': newRequestId(),
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (options.etag) headers['If-None-Match'] = options.etag
  if (options.ifMatch) headers['If-Match'] = options.ifMatch

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    })
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError('El servidor tardó demasiado', { code: 'timeout' })
    }
    throw new ApiError('Sin conexión con el servidor', { code: 'network_error' })
  } finally {
    window.clearTimeout(timeout)
    options.signal?.removeEventListener('abort', onAbort)
  }

  const etag = response.headers.get('ETag')
  const lastModified = response.headers.get('Last-Modified')
  const requestId = response.headers.get('X-Request-ID')

  if (response.status === 304) {
    return { data: null, notModified: true, etag, lastModified, requestId }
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
    const errorBody = body as
      | {
          error?: string
          message?: string
          field?: string | null
          item_id?: string | null
          task_id?: string | null
          shopping_item_id?: string | null
          current_revision?: number | null
          retry_after_seconds?: number | null
        }
      | null
    throw new ApiError(errorBody?.message ?? `Error ${response.status}`, {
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
  }
}

export interface ListParams {
  status?: string
  limit?: number
  offset?: number
  tag?: string | null
  dueDays?: number
  tz?: string
  etag?: string | null
}

export async function listTodos(params: ListParams = {}): Promise<ListResult<TodoIndexResponse>> {
  const query = buildQuery({
    status: params.status ?? 'all',
    limit: params.limit ?? 500,
    offset: params.offset ?? 0,
    tag: params.tag,
    due_days: params.dueDays,
    tz: params.tz ?? deviceTimeZone(),
  })
  const result = await request<TodoIndexResponse>(`/todos${query}`, { etag: params.etag })
  return {
    data: result.data,
    notModified: result.notModified,
    etag: result.etag,
    lastModified: result.lastModified,
  }
}

export async function listShopping(
  params: ListParams = {},
): Promise<ListResult<ShoppingIndexResponse>> {
  const query = buildQuery({
    status: params.status ?? 'all',
    limit: params.limit ?? 500,
    offset: params.offset ?? 0,
    tag: params.tag,
    due_days: params.dueDays,
    tz: params.tz ?? deviceTimeZone(),
  })
  const result = await request<ShoppingIndexResponse>(`/shopping${query}`, {
    etag: params.etag,
  })
  return {
    data: result.data,
    notModified: result.notModified,
    etag: result.etag,
    lastModified: result.lastModified,
  }
}

export async function getStatus(): Promise<StatusResponse> {
  const result = await request<StatusResponse>('/status')
  if (!result.data) throw new ApiError('Respuesta de estado vacía')
  return result.data
}

export async function createTodo(input: CreateTodoInput): Promise<Todo> {
  const result = await request<Todo>('/todos/tasks', { method: 'POST', body: input })
  if (!result.data) throw new ApiError('Respuesta vacía al crear la tarea')
  return result.data
}

export async function getTodo(id: string): Promise<Todo> {
  const result = await request<Todo>(`/todos/tasks/${encodeURIComponent(id)}`)
  if (!result.data) throw new ApiError('Respuesta vacía al leer la tarea')
  return result.data
}

export async function patchTodo(
  id: string,
  patch: UpdateTodoInput,
  etag: string,
): Promise<Todo> {
  const result = await request<Todo>(`/todos/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
    ifMatch: etag,
  })
  if (!result.data) throw new ApiError('Respuesta vacía al actualizar la tarea')
  return result.data
}

export async function deleteTodo(id: string, etag: string): Promise<void> {
  await request<null>(`/todos/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    ifMatch: etag,
  })
}

export async function createShoppingItem(
  input: CreateShoppingItemInput,
): Promise<ShoppingItem> {
  const result = await request<ShoppingItem>('/shopping/items', {
    method: 'POST',
    body: input,
  })
  if (!result.data) throw new ApiError('Respuesta vacía al crear el ítem')
  return result.data
}

export async function getShoppingItem(id: string): Promise<ShoppingItem> {
  const result = await request<ShoppingItem>(`/shopping/items/${encodeURIComponent(id)}`)
  if (!result.data) throw new ApiError('Respuesta vacía al leer el ítem')
  return result.data
}

export async function patchShoppingItem(
  id: string,
  patch: UpdateShoppingItemInput,
  etag: string,
): Promise<ShoppingItem> {
  const result = await request<ShoppingItem>(`/shopping/items/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
    ifMatch: etag,
  })
  if (!result.data) throw new ApiError('Respuesta vacía al actualizar el ítem')
  return result.data
}

export async function deleteShoppingItem(id: string, etag: string): Promise<void> {
  await request<null>(`/shopping/items/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    ifMatch: etag,
  })
}

export async function bulkCreateShopping(
  items: CreateShoppingItemInput[],
): Promise<BulkCreateShoppingResponse> {
  const result = await request<BulkCreateShoppingResponse>('/shopping/items/bulk', {
    method: 'POST',
    body: { items },
  })
  if (!result.data) throw new ApiError('Respuesta vacía al crear los ítems')
  return result.data
}

export async function bulkSetPurchased(
  ids: string[],
  purchased: boolean,
): Promise<BulkPurchasedResponse> {
  const result = await request<BulkPurchasedResponse>('/shopping/items/bulk', {
    method: 'PATCH',
    body: { ids, purchased },
  })
  if (!result.data) throw new ApiError('Respuesta vacía al actualizar los ítems')
  return result.data
}

export async function clearPurchased(before?: string): Promise<ClearPurchasedResponse> {
  const query = buildQuery({ before })
  const result = await request<ClearPurchasedResponse>(`/shopping/purchased${query}`, {
    method: 'DELETE',
  })
  if (!result.data) throw new ApiError('Respuesta vacía al vaciar los comprados')
  return result.data
}

export function revisionEtag(revision: number): string {
  return `"${revision}"`
}

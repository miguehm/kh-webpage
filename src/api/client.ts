import { deviceTimeZone } from '../domain/dates'
import type {
  BulkCreateShoppingResponse,
  BulkPurchasedResponse,
  ClearPurchasedResponse,
  CreateShoppingItemInput,
  CreateTodoInput,
  MoveTodoInput,
  ShoppingIndexResponse,
  ShoppingItem,
  StatusResponse,
  Todo,
  TodoIndexResponse,
  UpdateShoppingItemInput,
  UpdateTodoInput,
} from '../domain/types'
import i18n from '../i18n'
import { optionalAuthRequest } from '../auth/session'
import { ApiError } from './errors'
import type { ListResult } from './http'

export type { ApiResponse, ListResult } from './http'

function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue
    query.set(key, String(value))
  }
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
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
  const result = await optionalAuthRequest<TodoIndexResponse>(`/todos${query}`, { etag: params.etag })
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
  const result = await optionalAuthRequest<ShoppingIndexResponse>(`/shopping${query}`, {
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
  const result = await optionalAuthRequest<StatusResponse>('/status')
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function createTodo(input: CreateTodoInput): Promise<Todo> {
  const result = await optionalAuthRequest<Todo>('/todos/tasks', { method: 'POST', body: input })
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function getTodo(id: string): Promise<Todo> {
  const result = await optionalAuthRequest<Todo>(`/todos/tasks/${encodeURIComponent(id)}`)
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function patchTodo(
  id: string,
  patch: UpdateTodoInput,
  etag: string,
): Promise<Todo> {
  const result = await optionalAuthRequest<Todo>(`/todos/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
    ifMatch: etag,
  })
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function moveTodo(
  id: string,
  move: MoveTodoInput,
  etag: string,
): Promise<Todo> {
  const result = await optionalAuthRequest<Todo>(
    `/todos/tasks/${encodeURIComponent(id)}/move`,
    {
      method: 'POST',
      body: move,
      ifMatch: etag,
    },
  )
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function deleteTodo(id: string, etag: string): Promise<void> {
  await optionalAuthRequest<null>(`/todos/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    ifMatch: etag,
  })
}

export async function createShoppingItem(
  input: CreateShoppingItemInput,
): Promise<ShoppingItem> {
  const result = await optionalAuthRequest<ShoppingItem>('/shopping/items', {
    method: 'POST',
    body: input,
  })
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function getShoppingItem(id: string): Promise<ShoppingItem> {
  const result = await optionalAuthRequest<ShoppingItem>(`/shopping/items/${encodeURIComponent(id)}`)
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function patchShoppingItem(
  id: string,
  patch: UpdateShoppingItemInput,
  etag: string,
): Promise<ShoppingItem> {
  const result = await optionalAuthRequest<ShoppingItem>(`/shopping/items/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
    ifMatch: etag,
  })
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function deleteShoppingItem(id: string, etag: string): Promise<void> {
  await optionalAuthRequest<null>(`/shopping/items/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    ifMatch: etag,
  })
}

export async function bulkCreateShopping(
  items: CreateShoppingItemInput[],
): Promise<BulkCreateShoppingResponse> {
  const result = await optionalAuthRequest<BulkCreateShoppingResponse>('/shopping/items/bulk', {
    method: 'POST',
    body: { items },
  })
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function bulkSetPurchased(
  ids: string[],
  purchased: boolean,
): Promise<BulkPurchasedResponse> {
  const result = await optionalAuthRequest<BulkPurchasedResponse>('/shopping/items/bulk', {
    method: 'PATCH',
    body: { ids, purchased },
  })
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export async function clearPurchased(before?: string): Promise<ClearPurchasedResponse> {
  const query = buildQuery({ before })
  const result = await optionalAuthRequest<ClearPurchasedResponse>(`/shopping/purchased${query}`, {
    method: 'DELETE',
  })
  if (!result.data) throw new ApiError(i18n.t('errors.unknown'))
  return result.data
}

export function revisionEtag(revision: number): string {
  return `"${revision}"`
}

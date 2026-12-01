export interface Todo {
  id: string
  title: string
  tags: string[]
  details?: string
  due_date?: string | null
  parent_id: string | null
  position: number
  children_total: number
  children_open: number
  children_done: number
  done: boolean
  created_at: string
  updated_at: string
  done_at?: string | null
  revision: number
}

export interface ShoppingItem {
  id: string
  title: string
  tags: string[]
  details?: string
  due_date?: string | null
  quantity: number
  unit?: string | null
  price_minor?: number | null
  currency: string
  purchased: boolean
  created_at: string
  updated_at: string
  purchased_at?: string | null
  revision: number
}

export interface Counts {
  open: number
  done: number
  total: number
  due_soon: number
  overdue: number
}

export interface ShoppingCounts {
  open: number
  purchased: number
  total: number
  due_soon: number
  overdue: number
}

export interface TagCount {
  tag: string
  open: number
  done: number
  total: number
  due_soon: number
  overdue: number
}

export interface ShoppingTagCount {
  tag: string
  open: number
  purchased: number
  total: number
  due_soon: number
  overdue: number
}

export interface ShoppingTotals {
  currency: string
  open_minor: number
  purchased_minor: number
  total_minor: number
  unpriced_open: number
}

export interface TodoFilter {
  tag?: string | null
  status: 'open' | 'done' | 'all' | 'due_soon' | 'overdue'
  due_days?: number
}

export interface ShoppingFilter {
  tag?: string | null
  status: 'open' | 'purchased' | 'all' | 'due_soon' | 'overdue'
  due_days?: number
}

export interface TodoIndexResponse {
  schema_version: number
  generated_at: string
  filter: TodoFilter
  counts: Counts
  tags: TagCount[]
  offset: number
  limit: number
  returned_count: number
  truncated: boolean
  has_more: boolean
  next_offset: number | null
  items: Todo[]
}

export interface ShoppingIndexResponse {
  schema_version: number
  generated_at: string
  filter: ShoppingFilter
  counts: ShoppingCounts
  totals: ShoppingTotals
  tags: ShoppingTagCount[]
  offset: number
  limit: number
  returned_count: number
  truncated: boolean
  has_more: boolean
  next_offset: number | null
  items: ShoppingItem[]
}

export interface StatusResponse {
  schema_version: number
  version: string
  auth_enabled: boolean
  ready: boolean
  snapshot_generated_at?: string | null
  next_refresh_at?: string | null
  refresh_interval_seconds?: number | null
  todo_count: number
  shopping_item_count: number
  server_time: string
  last_refresh_error?: string | null
  last_refresh_error_at?: string | null
}

export interface ErrorResponse {
  error: string
  message: string
  field?: string | null
  item_id?: string | null
  task_id?: string | null
  shopping_item_id?: string | null
  retry_after_seconds?: number | null
  current_revision?: number | null
}

export interface AuthConfigResponse {
  auth_enabled: boolean
  methods: string[]
  device_tokens: boolean
  access_ttl_seconds?: number
  refresh_ttl_seconds?: number
  web_refresh_ttl_seconds?: number
  device_ttl_seconds?: number
}

export interface AuthUser {
  username: string
}

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in: number
  refresh_token?: string
  refresh_expires_in?: number
  device_token?: boolean
  device_id?: string
  user?: AuthUser
}

export interface RefreshResponse {
  access_token: string
  token_type: string
  expires_in: number
  refresh_token: string
  refresh_expires_in: number
  user?: AuthUser
}

export interface MeResponse {
  username: string
  token_use: 'access' | 'device'
  session_id: string
  expires_at: string
}

export interface DeviceSession {
  id: string
  name: string
  kind: 'refresh' | 'device'
  client?: string | null
  created_at: string
  last_used_at?: string | null
  expires_at: string
  current: boolean
}

export interface DeviceListResponse {
  devices: DeviceSession[]
}

export interface DeviceTokenResponse {
  device_id: string
  access_token: string
  token_type: string
  expires_in: number
  created_at: string
}

export interface CreateTodoInput {
  id?: string
  text: string
  tags?: string[]
  details?: string
  due_date?: string | null
  done?: boolean
  parent_id?: string | null
}

export interface MoveTodoInput {
  parent_id: string | null
  position: number
}

export interface UpdateTodoInput {
  text?: string
  tags?: string[]
  details?: string
  due_date?: string | null
  done?: boolean
}

export interface CreateShoppingItemInput {
  id?: string
  text: string
  tags?: string[]
  details?: string
  due_date?: string | null
  quantity?: number
  unit?: string | null
  price_minor?: number | null
  purchased?: boolean
}

export interface UpdateShoppingItemInput {
  text?: string
  tags?: string[]
  details?: string
  due_date?: string | null
  quantity?: number
  unit?: string | null
  price_minor?: number | null
  purchased?: boolean
}

export interface BulkCreateShoppingResponse {
  created_count: number
  existing_count: number
  items: ShoppingItem[]
}

export interface BulkPurchasedResponse {
  updated: string[]
  unchanged: string[]
  not_found: string[]
}

export interface ClearPurchasedResponse {
  deleted_count: number
}

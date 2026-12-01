import Dexie, { type Table } from 'dexie'
import type { CreateShoppingItemInput, CreateTodoInput, ShoppingItem, Todo } from '../domain/types'

export interface LocalTodo {
  id: string
  server: Todo | null
  overlay: Partial<Todo> & { deleted?: boolean }
  baseRevision: number | null
  etag: string | null
  hasPending: 0 | 1
  updatedAt: string
}

export interface LocalShoppingItem {
  id: string
  server: ShoppingItem | null
  overlay: Partial<ShoppingItem> & { deleted?: boolean }
  baseRevision: number | null
  etag: string | null
  hasPending: 0 | 1
  updatedAt: string
}

export interface OutboxOp {
  seq?: number
  entity: 'todo' | 'shopping'
  type: 'create' | 'update' | 'delete' | 'move' | 'purchase' | 'clear_purchased'
  entityId: string
  payload?: CreateTodoInput | CreateShoppingItemInput
  patch?: Record<string, unknown>
  move?: { parent_id: string | null; position: number }
  baseRevision?: number
  purchased?: boolean
  before?: string
  createdAt: number
  attempts: number
  nextAttemptAt: number
  rebased?: boolean
}

export interface MetaRecord {
  key: string
  value: string
}

export interface ConflictRecord {
  id?: number
  entity: 'todo' | 'shopping'
  entityId: string
  reason: string
  local?: unknown
  server?: unknown
  createdAt: string
}

class KhDB extends Dexie {
  todos!: Table<LocalTodo, string>
  shopping!: Table<LocalShoppingItem, string>
  outbox!: Table<OutboxOp, number>
  meta!: Table<MetaRecord, string>
  conflicts!: Table<ConflictRecord, number>

  constructor() {
    super('kh')
    this.version(1).stores({
      todos: 'id, hasPending, updatedAt',
      shopping: 'id, hasPending, updatedAt',
      outbox: '++seq, entity, type, entityId, nextAttemptAt',
      meta: 'key',
      conflicts: '++id, entity, entityId, createdAt',
    })
  }
}

export const db = new KhDB()

export function nowISO(): string {
  return new Date().toISOString()
}

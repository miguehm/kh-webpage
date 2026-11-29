import { nowISO, type LocalShoppingItem, type LocalTodo } from './db'
import type {
  CreateShoppingItemInput,
  CreateTodoInput,
  ShoppingItem,
  Todo,
} from '../domain/types'
import { mergeTags, normalizeTags, parseTagsFromText } from '../domain/tags'
import { newId } from '../lib/id'

export function effectiveTodo(row: LocalTodo): Todo | null {
  if (row.overlay.deleted) return null
  if (row.server) {
    return {
      ...row.server,
      ...row.overlay,
      tags: row.overlay.tags ?? row.server.tags ?? [],
      details: row.overlay.details ?? row.server.details,
      due_date:
        row.overlay.due_date !== undefined ? row.overlay.due_date : (row.server.due_date ?? null),
      done_at:
        row.overlay.done_at !== undefined ? row.overlay.done_at : (row.server.done_at ?? null),
    }
  }
  return row.overlay as Todo
}

export function effectiveShopping(row: LocalShoppingItem): ShoppingItem | null {
  if (row.overlay.deleted) return null
  if (row.server) {
    return {
      ...row.server,
      ...row.overlay,
      tags: row.overlay.tags ?? row.server.tags ?? [],
      details: row.overlay.details ?? row.server.details,
      due_date:
        row.overlay.due_date !== undefined ? row.overlay.due_date : (row.server.due_date ?? null),
      unit: row.overlay.unit !== undefined ? row.overlay.unit : (row.server.unit ?? null),
      price_minor:
        row.overlay.price_minor !== undefined
          ? row.overlay.price_minor
          : (row.server.price_minor ?? null),
      purchased: row.overlay.purchased ?? row.server.purchased,
      purchased_at:
        row.overlay.purchased_at !== undefined
          ? row.overlay.purchased_at
          : (row.server.purchased_at ?? null),
    }
  }
  return row.overlay as ShoppingItem
}

export function todoFromCreate(input: CreateTodoInput): Todo {
  const id = input.id ?? newId()
  const parsed = parseTagsFromText(input.text)
  const tags = normalizeTags([...parsed.tags, ...(input.tags ?? [])])
  const now = nowISO()
  return {
    id,
    title: parsed.title,
    tags,
    details: input.details?.trim() ?? '',
    due_date: input.due_date ?? null,
    done: Boolean(input.done),
    created_at: now,
    updated_at: now,
    done_at: input.done ? now : null,
    revision: 1,
  }
}

export function shoppingFromCreate(input: CreateShoppingItemInput): ShoppingItem {
  const id = input.id ?? newId()
  const parsed = parseTagsFromText(input.text)
  const tags = normalizeTags([...parsed.tags, ...(input.tags ?? [])])
  const now = nowISO()
  const purchased = Boolean(input.purchased)
  return {
    id,
    title: parsed.title,
    tags,
    details: input.details?.trim() ?? '',
    due_date: input.due_date ?? null,
    quantity: input.quantity && input.quantity > 0 ? input.quantity : 1,
    unit: input.unit ?? null,
    price_minor: input.price_minor ?? null,
    currency: 'MXN',
    purchased,
    created_at: now,
    updated_at: now,
    purchased_at: purchased ? now : null,
    revision: 1,
  }
}

export function mergedTodoOverlay(
  current: Todo,
  patch: Record<string, unknown>,
  now = nowISO(),
): Partial<Todo> {
  const overlay: Partial<Todo> = {}
  if (typeof patch.text === 'string') {
    const parsed = parseTagsFromText(patch.text)
    overlay.title = parsed.title
    if (!Array.isArray(patch.tags)) {
      overlay.tags = mergeTags(current.tags, parsed.tags)
    }
  }
  if (Array.isArray(patch.tags)) {
    overlay.tags = normalizeTags(patch.tags as string[])
  }
  if (typeof patch.details === 'string') {
    overlay.details = patch.details.trim()
  }
  if (patch.due_date !== undefined) {
    overlay.due_date = (patch.due_date as string | null) || null
  }
  if (typeof patch.done === 'boolean') {
    overlay.done = patch.done
    overlay.done_at = patch.done ? now : null
  }
  overlay.updated_at = now
  return overlay
}

export function mergedShoppingOverlay(
  current: ShoppingItem,
  patch: Record<string, unknown>,
  now = nowISO(),
): Partial<ShoppingItem> {
  const overlay: Partial<ShoppingItem> = {}
  if (typeof patch.text === 'string') {
    const parsed = parseTagsFromText(patch.text)
    overlay.title = parsed.title
    if (!Array.isArray(patch.tags)) {
      overlay.tags = mergeTags(current.tags, parsed.tags)
    }
  }
  if (Array.isArray(patch.tags)) {
    overlay.tags = normalizeTags(patch.tags as string[])
  }
  if (typeof patch.details === 'string') {
    overlay.details = patch.details.trim()
  }
  if (patch.due_date !== undefined) {
    overlay.due_date = (patch.due_date as string | null) || null
  }
  if (typeof patch.quantity === 'number') {
    overlay.quantity = patch.quantity
  }
  if (patch.unit !== undefined) {
    overlay.unit = (patch.unit as string | null) || null
  }
  if (patch.price_minor !== undefined) {
    overlay.price_minor = (patch.price_minor as number | null) ?? null
  }
  if (typeof patch.purchased === 'boolean') {
    overlay.purchased = patch.purchased
    overlay.purchased_at = patch.purchased ? now : null
  }
  overlay.updated_at = now
  return overlay
}

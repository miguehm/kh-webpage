import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../sync/request', () => ({ requestSync: vi.fn() }))

import { db } from './db'
import {
  applyServerTodo,
  createTodoLocal,
  deleteTodoLocal,
  listLocalTodos,
  updateTodoLocal,
} from './todos'
import {
  clearPurchasedLocal,
  createShoppingLocal,
  listLocalShopping,
  toggleShoppingPurchasedLocal,
  updateShoppingLocal,
} from './shopping'

describe('local repositories', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('creates, updates and deletes a todo through the outbox', async () => {
    const todo = await createTodoLocal({
      text: 'Comprar leche #casa',
      due_date: '2026-12-01',
    })
    expect(todo.title).toBe('Comprar leche')
    expect(todo.tags).toEqual(['casa'])
    expect(await listLocalTodos()).toHaveLength(1)
    expect(await db.outbox.count()).toBe(1)

    await updateTodoLocal(todo.id, { done: true, details: 'Sin lactosa' })
    const updated = (await listLocalTodos())[0]
    expect(updated.done).toBe(true)
    expect(updated.details).toBe('Sin lactosa')
    const createOp = await db.outbox.orderBy('seq').first()
    expect(createOp?.type).toBe('create')
    expect((createOp?.payload as { done: boolean }).done).toBe(true)

    // Simulate a synced task, then delete it: a delete op must be queued.
    await applyServerTodo(
      { ...updated, revision: 2, updated_at: '2026-11-29T12:00:00Z' },
      { clearAll: true },
    )
    await db.outbox.clear()
    await deleteTodoLocal(todo.id)
    expect(await listLocalTodos()).toHaveLength(0)
    const ops = await db.outbox.toArray()
    expect(ops.some((op) => op.type === 'delete')).toBe(true)
  })

  it('clears pending state when the server confirms a todo', async () => {
    const todo = await createTodoLocal({ text: 'Tarea' })
    await applyServerTodo(
      {
        ...todo,
        revision: 3,
        updated_at: '2026-11-29T12:00:00Z',
      },
      { clearAll: true },
    )
    const row = await db.todos.get(todo.id)
    expect(row?.hasPending).toBe(0)
    expect(row?.baseRevision).toBe(3)
  })

  it('coalesces shopping purchase and clears purchased items', async () => {
    const item = await createShoppingLocal({
      text: 'Leche #lacteos',
      quantity: 2,
      unit: 'l',
      price_minor: 480,
    })
    expect(item.title).toBe('Leche')
    expect(item.currency).toBe('MXN')

    await updateShoppingLocal(item.id, { price_minor: 500 })
    await toggleShoppingPurchasedLocal(item.id)
    const shopping = (await listLocalShopping())[0]
    expect(shopping.price_minor).toBe(500)
    expect(shopping.purchased).toBe(true)

    await clearPurchasedLocal()
    expect(await listLocalShopping()).toHaveLength(0)
    const ops = await db.outbox.toArray()
    expect(ops.some((op) => op.type === 'clear_purchased')).toBe(true)
  })
})

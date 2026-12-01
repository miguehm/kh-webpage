import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../sync/request', () => ({ requestSync: vi.fn() }))

import { db } from './db'
import {
  TodoHasChildrenError,
  applyServerTodo,
  createTodoLocal,
  deleteTodoLocal,
  listLocalTodos,
  moveTodoLocal,
  restoreTodoLocal,
  revertTodoDelete,
  saveServerTodos,
  updateTodoLocal,
} from './todos'
import type { CreateTodoInput, Todo } from '../domain/types'
import {
  clearPurchasedLocal,
  createShoppingLocal,
  listLocalShopping,
  toggleShoppingPurchasedLocal,
  updateShoppingLocal,
} from './shopping'

const serverTodo = (id: string, overrides: Partial<Todo> = {}): Todo => ({
  id,
  title: id,
  tags: [],
  parent_id: null,
  position: 0,
  children_total: 0,
  children_open: 0,
  children_done: 0,
  done: false,
  created_at: '2026-11-29T10:00:00Z',
  updated_at: '2026-11-29T10:00:00Z',
  revision: 1,
  ...overrides,
})

async function seed(...todos: Todo[]): Promise<void> {
  for (const todo of todos) {
    await applyServerTodo(todo, { clearAll: true })
  }
  await db.outbox.clear()
}

async function orderedIds(parentId: string | null = null): Promise<string[]> {
  return (await listLocalTodos())
    .filter((todo) => (todo.parent_id ?? null) === parentId)
    .sort((a, b) => a.position - b.position)
    .map((todo) => todo.id)
}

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

  it('creates a subtask at the tail of its parent group', async () => {
    await seed(serverTodo('p'))
    const first = await createTodoLocal({ text: 'Uno', parent_id: 'p' })
    const second = await createTodoLocal({ text: 'Dos', parent_id: 'p' })
    expect(first.parent_id).toBe('p')
    expect(second.position).toBe(1)
    const create = await db.outbox
      .where('entity')
      .equals('todo')
      .filter((op) => op.entityId === first.id)
      .first()
    expect((create?.payload as CreateTodoInput).parent_id).toBe('p')
  })

  it('reindexes siblings and coalesces repeated moves into one op', async () => {
    await seed(
      serverTodo('p'),
      serverTodo('a', { parent_id: 'p', position: 0 }),
      serverTodo('b', { parent_id: 'p', position: 1 }),
      serverTodo('c', { parent_id: 'p', position: 2 }),
    )
    await moveTodoLocal('c', { parent_id: 'p', position: 0 })
    expect(await orderedIds('p')).toEqual(['c', 'a', 'b'])
    let moves = (await db.outbox.toArray()).filter((op) => op.type === 'move')
    expect(moves).toHaveLength(1)
    expect(moves[0].move).toEqual({ parent_id: 'p', position: 0 })

    await moveTodoLocal('c', { parent_id: 'p', position: 2 })
    expect(await orderedIds('p')).toEqual(['a', 'b', 'c'])
    moves = (await db.outbox.toArray()).filter((op) => op.type === 'move')
    expect(moves).toHaveLength(1)
    expect(moves[0].move).toEqual({ parent_id: 'p', position: 2 })
  })

  it('moves a done child among open children without grouping by status', async () => {
    await seed(
      serverTodo('p'),
      serverTodo('done1', { parent_id: 'p', position: 0, done: true }),
      serverTodo('open1', { parent_id: 'p', position: 1 }),
      serverTodo('open2', { parent_id: 'p', position: 2 }),
    )
    await moveTodoLocal('done1', { parent_id: 'p', position: 2 })
    expect(await orderedIds('p')).toEqual(['open1', 'open2', 'done1'])
    await moveTodoLocal('done1', { parent_id: 'p', position: 1 })
    expect(await orderedIds('p')).toEqual(['open1', 'done1', 'open2'])
  })

  it('reindexes both groups when moving a child under another parent', async () => {
    await seed(
      serverTodo('p1'),
      serverTodo('p2'),
      serverTodo('c1', { parent_id: 'p1', position: 0 }),
      serverTodo('c2', { parent_id: 'p2', position: 0 }),
    )
    await moveTodoLocal('c1', { parent_id: 'p2', position: 0 })

    const rows = await listLocalTodos()
    expect(rows.find((row) => row.id === 'c1')).toMatchObject({
      parent_id: 'p2',
      position: 0,
    })
    expect(rows.find((row) => row.id === 'c2')?.position).toBe(1)
    expect(
      (await db.outbox.toArray()).filter((op) => op.type === 'move')[0].move,
    ).toEqual({ parent_id: 'p2', position: 0 })
  })

  it('updates the pending create and only adds a move when needed', async () => {
    await seed(
      serverTodo('p'),
      serverTodo('a', { parent_id: 'p', position: 0 }),
      serverTodo('b', { parent_id: 'p', position: 1 }),
    )
    const child = await createTodoLocal({ text: 'Nueva', parent_id: 'p' })
    await moveTodoLocal(child.id, { parent_id: 'p', position: 0 })
    expect(await orderedIds('p')).toEqual([child.id, 'a', 'b'])
    expect((await db.outbox.toArray()).map((op) => op.type)).toEqual(['create', 'move'])

    await moveTodoLocal(child.id, { parent_id: 'p', position: 2 })
    expect(await orderedIds('p')).toEqual(['a', 'b', child.id])
    expect((await db.outbox.toArray()).map((op) => op.type)).toEqual(['create'])
  })

  it('does not mark reindexed siblings as pending after a pull', async () => {
    await seed(
      serverTodo('p'),
      serverTodo('a', { parent_id: 'p', position: 0 }),
      serverTodo('b', { parent_id: 'p', position: 1 }),
    )
    await moveTodoLocal('b', { parent_id: 'p', position: 0 })
    // A pull can arrive before the move is pushed; it must not clear the
    // optimistic order or put a pending dot on the untouched sibling.
    await saveServerTodos([
      serverTodo('p'),
      serverTodo('a', { parent_id: 'p', position: 0 }),
      serverTodo('b', { parent_id: 'p', position: 1 }),
    ])
    expect((await db.todos.get('a'))?.hasPending).toBe(0)
    expect((await db.todos.get('b'))?.hasPending).toBe(1)
    expect(await orderedIds('p')).toEqual(['b', 'a'])
  })

  it('queues a move when other pending creates share the parent', async () => {
    await seed(serverTodo('p'))
    const first = await createTodoLocal({ text: 'Primera', parent_id: 'p' })
    const second = await createTodoLocal({ text: 'Segunda', parent_id: 'p' })
    await moveTodoLocal(first.id, { parent_id: 'p', position: 1 })
    expect(await orderedIds('p')).toEqual([second.id, first.id])
    const ops = await db.outbox.toArray()
    expect(ops.some((op) => op.type === 'move')).toBe(true)
    expect(ops.find((op) => op.type === 'move')?.move).toEqual({
      parent_id: 'p',
      position: 1,
    })
  })

  it('blocks deleting a task with children and restores a deleted child position', async () => {
    await seed(
      serverTodo('p'),
      serverTodo('a', { parent_id: 'p', position: 0 }),
      serverTodo('b', { parent_id: 'p', position: 1 }),
      serverTodo('c', { parent_id: 'p', position: 2 }),
    )
    await expect(deleteTodoLocal('p')).rejects.toBeInstanceOf(TodoHasChildrenError)

    await deleteTodoLocal('b')
    expect(await orderedIds('p')).toEqual(['a', 'c'])

    await restoreTodoLocal(serverTodo('b', { parent_id: 'p', position: 1 }))
    expect(await orderedIds('p')).toEqual(['a', 'b', 'c'])
    const ops = await db.outbox.toArray()
    expect(ops.some((op) => op.type === 'delete')).toBe(false)
    expect(ops.some((op) => op.type === 'create')).toBe(true)
    expect(ops.some((op) => op.type === 'move')).toBe(true)
  })

  it('reverts a server-rejected parent delete', async () => {
    await seed(serverTodo('p'))
    await deleteTodoLocal('p')
    expect(await listLocalTodos()).toHaveLength(0)
    await revertTodoDelete('p')
    expect(await listLocalTodos()).toHaveLength(1)
    expect((await db.outbox.toArray()).some((op) => op.type === 'delete')).toBe(false)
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

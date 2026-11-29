import type { CreateTodoInput, Todo, UpdateTodoInput } from '../domain/types'
import { normalizeTags } from '../domain/tags'
import { db, nowISO, type LocalTodo } from './db'
import { effectiveTodo, mergedTodoOverlay, todoFromCreate } from './mappers'
import { deleteOp, deleteOps, findOp, findOps, newOp, updateOp } from './outbox'
import { revisionEtag } from '../api/client'
import { requestSync } from '../sync/request'

export async function listLocalTodos(): Promise<Todo[]> {
  const rows = await db.todos.toArray()
  return rows
    .map(effectiveTodo)
    .filter((todo): todo is Todo => Boolean(todo))
}

export async function getLocalTodo(id: string): Promise<Todo | null> {
  const row = await db.todos.get(id)
  return row ? effectiveTodo(row) : null
}

export async function createTodoLocal(input: CreateTodoInput): Promise<Todo> {
  const todo = await db.transaction('rw', db.todos, db.outbox, async () => {
    const todo = todoFromCreate(input)
    const now = nowISO()
    const row: LocalTodo = {
      id: todo.id,
      server: null,
      overlay: todo,
      baseRevision: null,
      etag: null,
      hasPending: 1,
      updatedAt: now,
    }
    await db.todos.put(row)
    await db.outbox.add(
      newOp({
        entity: 'todo',
        type: 'create',
        entityId: todo.id,
        payload: {
          id: todo.id,
          text: input.text,
          tags: todo.tags,
          details: todo.details,
          due_date: todo.due_date,
          done: todo.done,
        },
      }),
    )
    return todo
  })
  requestSync()
  return todo
}

function sanitizeTodoPatch(patch: UpdateTodoInput): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (patch.text !== undefined) out.text = patch.text
  if (patch.tags !== undefined) out.tags = normalizeTags(patch.tags)
  if (patch.details !== undefined) out.details = patch.details.trim()
  if (patch.due_date !== undefined) out.due_date = patch.due_date || null
  if (patch.done !== undefined) out.done = patch.done
  return out
}

export async function updateTodoLocal(id: string, patch: UpdateTodoInput): Promise<Todo | null> {
  const updated = await db.transaction('rw', db.todos, db.outbox, async () => {
    const row = await db.todos.get(id)
    if (!row) return null
    if (await findOp('todo', 'delete', id)) return effectiveTodo(row)

    const current = effectiveTodo(row)
    if (!current) return null
    const now = nowISO()
    const overlay = { ...row.overlay, ...mergedTodoOverlay(current, patch as Record<string, unknown>, now) }
    const cleanPatch = sanitizeTodoPatch(patch)

    const createOp = await findOp('todo', 'create', id)
    if (createOp) {
      const payload = {
        ...(createOp.payload as CreateTodoInput),
        id,
        text: typeof cleanPatch.text === 'string' ? cleanPatch.text : current.title,
        tags: overlay.tags ?? current.tags,
        details: overlay.details ?? current.details ?? '',
        due_date: overlay.due_date ?? null,
        done: overlay.done ?? current.done,
      }
      if (createOp.seq !== undefined) await updateOp(createOp.seq, { payload })
    } else {
      const update = await findOp('todo', 'update', id)
      if (update?.seq !== undefined) {
        await updateOp(update.seq, {
          patch: { ...(update.patch ?? {}), ...cleanPatch },
        })
      } else {
        await db.outbox.add(
          newOp({
            entity: 'todo',
            type: 'update',
            entityId: id,
            baseRevision: row.baseRevision ?? current.revision,
            patch: cleanPatch,
          }),
        )
      }
    }

    const nextRow: LocalTodo = {
      ...row,
      overlay,
      hasPending: 1,
      updatedAt: now,
    }
    await db.todos.put(nextRow)
    return effectiveTodo(nextRow)
  })
  requestSync()
  return updated
}

export async function toggleTodoDoneLocal(id: string): Promise<Todo | null> {
  const todo = await getLocalTodo(id)
  if (!todo) return null
  return updateTodoLocal(id, { done: !todo.done })
}

export async function deleteTodoLocal(id: string): Promise<void> {
  await db.transaction('rw', db.todos, db.outbox, async () => {
    const row = await db.todos.get(id)
    if (!row) return
    if (row.server === null) {
      const ops = await findOps('todo', id)
      await deleteOps(ops)
      await db.todos.delete(id)
      return
    }

    const ops = await findOps('todo', id)
    await deleteOps(ops.filter((op) => op.type === 'update'))
    if (!ops.some((op) => op.type === 'delete')) {
      await db.outbox.add(
        newOp({
          entity: 'todo',
          type: 'delete',
          entityId: id,
          baseRevision: row.baseRevision ?? row.server.revision,
        }),
      )
    }
    await db.todos.put({
      ...row,
      overlay: { ...row.overlay, deleted: true },
      hasPending: 1,
      updatedAt: nowISO(),
    })
  })
  requestSync()
}

export async function applyServerTodo(
  todo: Todo,
  options: { clearAll?: boolean; clearKeys?: string[] } = {},
): Promise<void> {
  await db.todos.put(
    await (async () => {
      const row = await db.todos.get(todo.id)
      let overlay: Partial<Todo> & { deleted?: boolean } = {}
      if (row && !options.clearAll) {
        overlay = { ...row.overlay }
        for (const key of options.clearKeys ?? []) {
          delete overlay[key as keyof Todo]
        }
      }
      const hasPending = Object.keys(overlay).length > 0
      return {
        id: todo.id,
        server: todo,
        overlay,
        baseRevision: todo.revision,
        etag: revisionEtag(todo.revision),
        hasPending: hasPending ? 1 : 0,
        updatedAt: todo.updated_at,
      } satisfies LocalTodo
    })(),
  )
}

export async function saveServerTodos(todos: Todo[]): Promise<void> {
  await db.transaction('rw', db.todos, async () => {
    for (const todo of todos) {
      const row = await db.todos.get(todo.id)
      if (row) {
        await db.todos.put({
          ...row,
          server: todo,
          baseRevision: todo.revision,
          etag: revisionEtag(todo.revision),
          updatedAt: todo.updated_at,
        })
      } else {
        await db.todos.put({
          id: todo.id,
          server: todo,
          overlay: {},
          baseRevision: todo.revision,
          etag: revisionEtag(todo.revision),
          hasPending: 0,
          updatedAt: todo.updated_at,
        })
      }
    }
  })
}

export async function pruneTodos(serverIds: Set<string>): Promise<void> {
  await db.transaction('rw', db.todos, db.outbox, async () => {
    const rows = await db.todos.toArray()
    for (const row of rows) {
      if (serverIds.has(row.id)) continue
      if (row.server === null) continue
      if (row.hasPending) {
        const ops = await findOps('todo', row.id)
        await deleteOps(ops)
      }
      await db.todos.delete(row.id)
    }
  })
}

export async function removeTodoLocal(id: string): Promise<void> {
  await db.transaction('rw', db.todos, db.outbox, async () => {
    const ops = await findOps('todo', id)
    await deleteOps(ops)
    await db.todos.delete(id)
  })
}

export async function clearTodoOutboxOps(id: string): Promise<void> {
  const ops = await findOps('todo', id)
  await deleteOps(ops)
}

export async function deleteTodoOp(op: Parameters<typeof deleteOp>[0]): Promise<void> {
  await deleteOp(op)
}

import type { CreateTodoInput, MoveTodoInput, Todo, UpdateTodoInput } from '../domain/types'
import { normalizeTags } from '../domain/tags'
import { MAX_SUBTASKS, sortByPosition, visibleMoveTarget } from '../domain/todoHierarchy'
import { db, nowISO, type LocalTodo } from './db'
import { effectiveTodo, mergedTodoOverlay, todoFromCreate } from './mappers'
import { deleteOp, deleteOps, findOp, findOps, newOp, updateOp } from './outbox'
import { revisionEtag } from '../api/client'
import { requestSync } from '../sync/request'

export class TodoHasChildrenError extends Error {
  constructor() {
    super('task has subtasks; delete them first')
    this.name = 'TodoHasChildrenError'
  }
}

export class TodoChildLimitError extends Error {
  constructor() {
    super('a task can have at most 100 subtasks')
    this.name = 'TodoChildLimitError'
  }
}

function tailPosition(todos: Todo[], parentId: string | null): number {
  let tail = 0
  for (const todo of todos) {
    if ((todo.parent_id ?? null) !== parentId) continue
    const next = (todo.position ?? 0) + 1
    if (next > tail) tail = next
  }
  return tail
}

async function effectiveEntries(): Promise<Array<{ row: LocalTodo; todo: Todo }>> {
  const entries: Array<{ row: LocalTodo; todo: Todo }> = []
  for (const row of await db.todos.toArray()) {
    const todo = effectiveTodo(row)
    if (todo) entries.push({ row, todo })
  }
  return entries
}

async function saveOrder(
  entries: Array<{ row: LocalTodo; todo: Todo }>,
  groups: Todo[][],
  movedId: string,
  movedParent: string | null,
  now: string,
): Promise<void> {
  const positions = new Map<string, number>()
  for (const group of groups) {
    group.forEach((todo, index) => positions.set(todo.id, index))
  }
  for (const entry of entries) {
    const position = positions.get(entry.todo.id)
    if (position === undefined) continue
    const isMoved = entry.todo.id === movedId
    if (!isMoved && entry.todo.position === position) continue
    const overlay = { ...entry.row.overlay, position }
    if (isMoved) overlay.parent_id = movedParent
    await db.todos.put({
      ...entry.row,
      overlay,
      hasPending: isMoved ? 1 : entry.row.hasPending,
      updatedAt: isMoved ? now : entry.row.updatedAt,
    })
  }
}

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
    const parentId = input.parent_id ?? null
    const entries = await effectiveEntries()
    const siblings = entries
      .map((entry) => entry.todo)
      .filter((candidate) => (candidate.parent_id ?? null) === parentId)
    if (parentId && siblings.length >= MAX_SUBTASKS) {
      throw new TodoChildLimitError()
    }
    const todo = todoFromCreate(input)
    todo.parent_id = parentId
    todo.position = tailPosition(entries.map((entry) => entry.todo), parentId)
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
    // Undo of a deleted server task reuses the id: drop the pending delete (and
    // any other stale op) so the create wins and the task is not removed again
    // on the next sync.
    const existing = await db.todos.get(todo.id)
    if (existing?.overlay.deleted) {
      await deleteOps(await findOps('todo', todo.id))
    } else {
      const deleteOp = await findOp('todo', 'delete', todo.id)
      if (deleteOp) await deleteOps([deleteOp])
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
          parent_id: parentId,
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

export async function moveTodoLocal(id: string, move: MoveTodoInput): Promise<Todo | null> {
  const updated = await db.transaction('rw', db.todos, db.outbox, async () => {
    const row = await db.todos.get(id)
    if (!row) return null
    if (await findOp('todo', 'delete', id)) return effectiveTodo(row)

    const entries = await effectiveEntries()
    const current = entries.find((entry) => entry.todo.id === id)?.todo
    if (!current) return null

    const oldParent = current.parent_id ?? null
    const newParent = move.parent_id ?? null
    const target = Math.max(0, Math.floor(move.position))
    const allTodos = entries.map((entry) => entry.todo)
    const oldGroup = sortByPosition(
      allTodos.filter((todo) => (todo.parent_id ?? null) === oldParent),
    )
    const targetGroup =
      oldParent === newParent
        ? oldGroup
        : sortByPosition(allTodos.filter((todo) => (todo.parent_id ?? null) === newParent))

    if (newParent && oldParent !== newParent && targetGroup.length >= MAX_SUBTASKS) {
      throw new TodoChildLimitError()
    }

    const baseCount =
      oldParent === newParent ? Math.max(0, oldGroup.length - 1) : targetGroup.length
    const insertAt = Math.min(target, baseCount)

    let oldOrder: Todo[] = []
    let newOrder: Todo[] = []
    if (oldParent === newParent) {
      newOrder = oldGroup.filter((todo) => todo.id !== id)
      newOrder.splice(insertAt, 0, current)
    } else {
      oldOrder = oldGroup.filter((todo) => todo.id !== id)
      newOrder = targetGroup.filter((todo) => todo.id !== id)
      newOrder.splice(insertAt, 0, current)
    }

    const unchanged =
      oldParent === newParent &&
      newOrder.length === oldGroup.length &&
      newOrder.every((todo, index) => todo.id === oldGroup[index]?.id)
    if (unchanged) return current

    const now = nowISO()
    await saveOrder(
      entries,
      oldParent === newParent ? [newOrder] : [oldOrder, newOrder],
      id,
      newParent,
      now,
    )

    const targetPosition = newOrder.findIndex((todo) => todo.id === id)
    const createOp = await findOp('todo', 'create', id)
    const moveOp = await findOp('todo', 'move', id)
    const nextMove = { parent_id: newParent, position: targetPosition }

    if (createOp) {
      if (createOp.seq !== undefined) {
        await updateOp(createOp.seq, {
          payload: {
            ...(createOp.payload as CreateTodoInput),
            parent_id: newParent,
          },
        })
      }
      // The server appends a new task to the end of its group, but when other
      // creates for the same parent are still queued the server's tail may not
      // be this task's tail. In that case queue the move even for the last
      // local position.
      const otherCreates = (
        await db.outbox.where('entity').equals('todo').toArray()
      ).filter(
        (op) =>
          op.type === 'create' &&
          op.entityId !== id &&
          (((op.payload as CreateTodoInput).parent_id ?? null) === newParent),
      ).length
      const atTail = targetPosition === newOrder.length - 1 && otherCreates === 0
      if (atTail) {
        if (moveOp) await deleteOps([moveOp])
      } else if (moveOp?.seq !== undefined) {
        await updateOp(moveOp.seq, { move: nextMove, baseRevision: 1 })
      } else {
        await db.outbox.add(
          newOp({
            entity: 'todo',
            type: 'move',
            entityId: id,
            baseRevision: 1,
            move: nextMove,
          }),
        )
      }
    } else if (moveOp?.seq !== undefined) {
      await updateOp(moveOp.seq, {
        move: nextMove,
        baseRevision: row.baseRevision ?? current.revision,
      })
    } else {
      await db.outbox.add(
        newOp({
          entity: 'todo',
          type: 'move',
          entityId: id,
          baseRevision: row.baseRevision ?? current.revision,
          move: nextMove,
        }),
      )
    }

    const nextRow = await db.todos.get(id)
    return nextRow ? effectiveTodo(nextRow) : current
  })
  requestSync()
  return updated
}

export async function moveTodoByVisible(
  id: string,
  delta: -1 | 1,
  visible: Todo[],
): Promise<Todo | null> {
  const entries = await effectiveEntries()
  const current = entries.find((entry) => entry.todo.id === id)?.todo
  if (!current) return null
  const fullSiblings = sortByPosition(
    entries
      .map((entry) => entry.todo)
      .filter((todo) => (todo.parent_id ?? null) === (current.parent_id ?? null)),
  )
  const target = visibleMoveTarget(visible, fullSiblings, id, delta)
  if (target === null) return null
  return moveTodoLocal(id, { parent_id: current.parent_id ?? null, position: target })
}

export async function restoreTodoLocal(snapshot: Todo): Promise<Todo> {
  const created = await createTodoLocal({
    id: snapshot.id,
    text: snapshot.title,
    tags: snapshot.tags,
    details: snapshot.details,
    due_date: snapshot.due_date,
    done: snapshot.done,
    parent_id: snapshot.parent_id ?? null,
  })
  const entries = await effectiveEntries()
  const restored = entries.find((entry) => entry.todo.id === created.id)?.todo
  if (!restored) return created
  if (restored.position === snapshot.position) return restored
  return (
    (await moveTodoLocal(created.id, {
      parent_id: snapshot.parent_id ?? null,
      position: snapshot.position,
    })) ?? restored
  )
}

export async function revertTodoDelete(id: string): Promise<void> {
  await db.transaction('rw', db.todos, db.outbox, async () => {
    const row = await db.todos.get(id)
    if (!row) return
    const ops = await findOps('todo', id)
    await deleteOps(ops.filter((op) => op.type === 'delete'))
    const overlay = { ...row.overlay }
    delete overlay.deleted
    await db.todos.put({
      ...row,
      overlay,
      hasPending: Object.keys(overlay).length > 0 ? 1 : 0,
      updatedAt: nowISO(),
    })
  })
}

export async function deleteTodoLocal(id: string): Promise<void> {
  await db.transaction('rw', db.todos, db.outbox, async () => {
    const row = await db.todos.get(id)
    if (!row) return
    const entries = await effectiveEntries()
    if (entries.some((entry) => (entry.todo.parent_id ?? null) === id)) {
      throw new TodoHasChildrenError()
    }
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
  await db.transaction('rw', db.todos, db.outbox, async () => {
    const pendingOps = await db.outbox.where('entity').equals('todo').toArray()
    const pendingIds = new Set(pendingOps.map((op) => op.entityId))
    const hasPendingMove = pendingOps.some((op) => op.type === 'move')
    for (const todo of todos) {
      const row = await db.todos.get(todo.id)
      if (row) {
        let overlay = row.overlay
        // Without a pending move the server is authoritative for hierarchy and
        // order. Local reindexing is only an optimistic bridge until the
        // matching move has been pushed. Other pending edits must not keep a
        // stale reindex alive.
        if (!hasPendingMove) {
          overlay = { ...overlay }
          delete overlay.parent_id
          delete overlay.position
        }
        const keys = Object.keys(overlay)
        const orderOnly = keys.every((key) => key === 'position' || key === 'parent_id')
        await db.todos.put({
          ...row,
          server: todo,
          overlay,
          baseRevision: todo.revision,
          etag: revisionEtag(todo.revision),
          hasPending: keys.length > 0 && (!orderOnly || pendingIds.has(todo.id)) ? 1 : 0,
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

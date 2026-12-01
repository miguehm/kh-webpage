import {
  clearPurchased,
  createShoppingItem,
  createTodo,
  deleteShoppingItem,
  deleteTodo,
  getShoppingItem,
  getTodo,
  listShopping,
  listTodos,
  moveTodo,
  patchShoppingItem,
  patchTodo,
  revisionEtag,
} from '../api/client'
import { ApiError, errorMessage } from '../api/errors'
import i18n from '../i18n'
import { useAuthStore } from '../auth/authStore'
import { isOnline, onNetworkChange } from '../platform/network'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { db, type OutboxOp } from '../db/db'
import { getMeta, setMeta } from '../db/meta'
import { deleteOp, pendingOps, updateOp } from '../db/outbox'
import {
  applyServerShopping,
  pruneShopping,
  removeShoppingLocal,
  saveServerShopping,
} from '../db/shopping'
import {
  applyServerTodo,
  pruneTodos,
  removeTodoLocal,
  revertTodoDelete,
  saveServerTodos,
} from '../db/todos'
import type {
  CreateShoppingItemInput,
  CreateTodoInput,
  ShoppingItem,
  Todo,
  UpdateShoppingItemInput,
  UpdateTodoInput,
} from '../domain/types'
import { useSyncStore } from './status'

const PAGE_SIZE = 500
const MAX_PAGES = 20

export interface SyncOutcome {
  ok: boolean
  reason: string
  pushed: number
  at: string
  error?: string
  offline?: boolean
}

let syncing = false
let started = false
let cleanup: (() => void) | null = null

function setSync(patch: Parameters<ReturnType<typeof useSyncStore.getState>['set']>[0]) {
  useSyncStore.getState().set(patch)
}

export async function refreshSyncCounts(): Promise<void> {
  const [pending, conflicts] = await Promise.all([
    db.outbox.count(),
    db.conflicts.count(),
  ])
  setSync({ pending, conflicts })
}

async function pullTodos(): Promise<void> {
  const etag = await getMeta('todos.etag')
  const storedPages = Number((await getMeta('todos.pages')) ?? '0')
  let offset = 0
  let pages = 0
  let firstEtag: string | null = null
  let schema: number | null = null
  const all: Todo[] = []

  while (pages < MAX_PAGES) {
    const useEtag = offset === 0 && storedPages <= 1 ? etag : null
    const result = await listTodos({
      status: 'all',
      limit: PAGE_SIZE,
      offset,
      etag: useEtag,
    })
    if (result.notModified) return
    if (!result.data) return
    if (offset === 0) firstEtag = result.etag
    if (schema === null && typeof result.data.schema_version === 'number') {
      schema = result.data.schema_version
    }
    all.push(...result.data.items)
    pages += 1
    if (!result.data.has_more || result.data.next_offset == null) break
    offset = result.data.next_offset
  }

  await saveServerTodos(all)
  await pruneTodos(new Set(all.map((todo) => todo.id)))
  if (schema !== null) await setMeta('todos.schema', String(schema))
  await setMeta('todos.pages', String(Math.max(1, pages)))
  await setMeta('todos.lastSync', new Date().toISOString())
  if (firstEtag) await setMeta('todos.etag', firstEtag)
}

async function pullShopping(): Promise<void> {
  const etag = await getMeta('shopping.etag')
  const storedPages = Number((await getMeta('shopping.pages')) ?? '0')
  let offset = 0
  let pages = 0
  let firstEtag: string | null = null
  const all: ShoppingItem[] = []

  while (pages < MAX_PAGES) {
    const useEtag = offset === 0 && storedPages <= 1 ? etag : null
    const result = await listShopping({
      status: 'all',
      limit: PAGE_SIZE,
      offset,
      etag: useEtag,
    })
    if (result.notModified) return
    if (!result.data) return
    if (offset === 0) firstEtag = result.etag
    all.push(...result.data.items)
    pages += 1
    if (!result.data.has_more || result.data.next_offset == null) break
    offset = result.data.next_offset
  }

  await saveServerShopping(all)
  await pruneShopping(new Set(all.map((item) => item.id)))
  await setMeta('shopping.pages', String(Math.max(1, pages)))
  await setMeta('shopping.lastSync', new Date().toISOString())
  if (firstEtag) await setMeta('shopping.etag', firstEtag)
}

function keysForOp(op: OutboxOp): string[] {
  if (op.type === 'update') {
    return [...Object.keys(op.patch ?? {}), 'updated_at', 'done_at']
  }
  if (op.type === 'move') {
    return ['parent_id', 'position', 'updated_at']
  }
  if (op.type === 'purchase') {
    return ['purchased', 'purchased_at', 'updated_at']
  }
  return []
}

async function recordConflict(
  op: OutboxOp,
  reason: string,
  local: unknown,
  server: unknown,
): Promise<void> {
  await db.conflicts.add({
    entity: op.entity,
    entityId: op.entityId,
    reason,
    local,
    server,
    createdAt: new Date().toISOString(),
  })
  await refreshSyncCounts()
}

async function applyServerResult(op: OutboxOp, server: Todo | ShoppingItem): Promise<void> {
  if (op.entity === 'todo') {
    await applyServerTodo(server as Todo, {
      clearAll: op.type === 'create',
      clearKeys: op.type === 'create' ? [] : keysForOp(op),
    })
  } else {
    await applyServerShopping(server as ShoppingItem, {
      clearAll: op.type === 'create',
      clearKeys: op.type === 'create' ? [] : keysForOp(op),
    })
  }
}

async function pushOne(op: OutboxOp): Promise<void> {
  switch (`${op.entity}.${op.type}`) {
    case 'todo.create': {
      const server = await createTodo(op.payload as CreateTodoInput)
      await applyServerResult(op, server)
      return
    }
    case 'todo.update': {
      const patch = op.patch as UpdateTodoInput
      const server = await patchTodo(
        op.entityId,
        patch,
        revisionEtag(op.baseRevision ?? 1),
      )
      await applyServerResult(op, server)
      return
    }
    case 'todo.move': {
      const move = op.move
      if (!move) throw new ApiError(i18n.t('errors.unknown'))
      const server = await moveTodo(
        op.entityId,
        move,
        revisionEtag(op.baseRevision ?? 1),
      )
      await applyServerResult(op, server)
      return
    }
    case 'todo.delete': {
      await deleteTodo(op.entityId, op.rebased ? '*' : revisionEtag(op.baseRevision ?? 1))
      await removeTodoLocal(op.entityId)
      return
    }
    case 'shopping.create': {
      const server = await createShoppingItem(op.payload as CreateShoppingItemInput)
      await applyServerResult(op, server)
      return
    }
    case 'shopping.update': {
      const patch = op.patch as UpdateShoppingItemInput
      const server = await patchShoppingItem(
        op.entityId,
        patch,
        revisionEtag(op.baseRevision ?? 1),
      )
      await applyServerResult(op, server)
      return
    }
    case 'shopping.purchase': {
      const server = await patchShoppingItem(
        op.entityId,
        { purchased: op.purchased },
        revisionEtag(op.baseRevision ?? 1),
      )
      await applyServerResult(op, server)
      return
    }
    case 'shopping.delete': {
      await deleteShoppingItem(
        op.entityId,
        op.rebased ? '*' : revisionEtag(op.baseRevision ?? 1),
      )
      await removeShoppingLocal(op.entityId)
      return
    }
    case 'shopping.clear_purchased': {
      await clearPurchased(op.before)
      await db.meta.delete('shopping.etag')
      return
    }
    default:
      throw new ApiError(`Operación desconocida: ${op.entity}.${op.type}`)
  }
}

async function handleMissing(op: OutboxOp): Promise<void> {
  if (op.entity === 'todo') await removeTodoLocal(op.entityId)
  else await removeShoppingLocal(op.entityId)
}

async function reconcile(op: OutboxOp, error: ApiError): Promise<void> {
  let current: Todo | ShoppingItem
  if (op.entity === 'todo') {
    try {
      current = await getTodo(op.entityId)
    } catch {
      await handleMissing(op)
      return
    }
  } else {
    try {
      current = await getShoppingItem(op.entityId)
    } catch {
      await handleMissing(op)
      return
    }
  }

  if (op.rebased && op.type !== 'delete') {
    await recordConflict(
      op,
      error.code,
      op.patch ?? op.payload ?? op.move ?? op.purchased,
      current,
    )
    if (op.entity === 'todo') {
      await applyServerTodo(current as Todo, { clearKeys: keysForOp(op) })
    } else {
      await applyServerShopping(current as ShoppingItem, { clearKeys: keysForOp(op) })
    }
    return
  }

  if (op.seq !== undefined) {
    await updateOp(op.seq, {
      baseRevision: current.revision,
      rebased: true,
      nextAttemptAt: 0,
    })
  }
  await pushOne({
    ...op,
    baseRevision: current.revision,
    rebased: true,
  })
}

async function scheduleRetry(op: OutboxOp): Promise<void> {
  const attempts = (op.attempts ?? 0) + 1
  const delay = Math.min(60_000, 1_000 * 2 ** attempts) + Math.floor(Math.random() * 1_000)
  if (op.seq !== undefined) {
    await updateOp(op.seq, {
      attempts,
      nextAttemptAt: Date.now() + delay,
    })
  }
}

async function hasDueOps(): Promise<boolean> {
  const ops = await pendingOps()
  return ops.some((op) => op.nextAttemptAt <= Date.now())
}

async function pushOutbox(): Promise<number> {
  const ops = await pendingOps()
  let pushed = 0
  for (const op of ops) {
    if (op.nextAttemptAt > Date.now()) continue
    try {
      await pushOne(op)
      await deleteOp(op)
      pushed += 1
    } catch (error) {
      if (error instanceof ApiError && error.isConflict) {
        await reconcile(op, error)
        await deleteOp(op)
        pushed += 1
        continue
      }
      if (error instanceof ApiError && error.status === 404) {
        await handleMissing(op)
        await deleteOp(op)
        continue
      }
      if (error instanceof ApiError && error.isAuth) {
        useAuthStore.getState().handleAuthLoss(errorMessage(error))
        setSync({ state: 'auth', error: errorMessage(error) })
        throw error
      }
      if (error instanceof ApiError && error.isRetryable) {
        await scheduleRetry(op)
        throw error
      }
      if (
        error instanceof ApiError &&
        error.code === 'has_children' &&
        op.entity === 'todo' &&
        op.type === 'delete'
      ) {
        await revertTodoDelete(op.entityId)
        await recordConflict(op, error.code, { deleted: true }, null)
        await deleteOp(op)
        continue
      }
      if (
        error instanceof ApiError &&
        op.entity === 'todo' &&
        op.type === 'create' &&
        error.field === 'parent_id'
      ) {
        await removeTodoLocal(op.entityId)
        await recordConflict(op, error.code, op.payload, null)
        await deleteOp(op)
        continue
      }
      if (error instanceof ApiError && op.entity === 'todo' && op.type === 'move') {
        try {
          const current = await getTodo(op.entityId)
          await applyServerTodo(current, {
            clearKeys: ['parent_id', 'position', 'updated_at'],
          })
        } catch {
          // The pull after the failed push will restore the server order.
        }
      }
      await recordConflict(op, errorMessage(error), op.patch ?? op.payload ?? op.move, null)
      await deleteOp(op)
    }
  }
  return pushed
}

export async function syncNow(reason = 'manual'): Promise<SyncOutcome | null> {
  if (syncing) return null
  const at = new Date().toISOString()
  const { authEnabled, status } = useAuthStore.getState()
  if (authEnabled && status !== 'authenticated') {
    const message = i18n.t('auth.sessionExpired')
    setSync({ state: 'auth', error: message })
    return { ok: false, reason, pushed: 0, at, error: message }
  }
  if (!(await isOnline())) {
    setSync({ state: 'offline', error: null })
    await refreshSyncCounts()
    return { ok: false, reason, pushed: 0, at, error: 'offline', offline: true }
  }

  syncing = true
  let pushed = 0
  setSync({ state: 'syncing', error: null })
  try {
    pushed = await pushOutbox()
    await pullTodos()
    await pullShopping()
    const now = new Date().toISOString()
    await setMeta('sync.last', now)
    setSync({ state: 'idle', lastSync: now, error: null })
    return { ok: true, reason, pushed, at: now }
  } catch (error) {
    let offline = false
    if (error instanceof ApiError && error.isAuth) {
      useAuthStore.getState().handleAuthLoss(errorMessage(error))
      setSync({ state: 'auth', error: errorMessage(error) })
    } else if (error instanceof ApiError && error.isOffline) {
      offline = true
      setSync({ state: 'offline', error: null })
    } else {
      setSync({ state: 'error', error: errorMessage(error) })
    }
    return { ok: false, reason, pushed, at, error: errorMessage(error), offline }
  } finally {
    syncing = false
    await refreshSyncCounts()
    if (useSyncStore.getState().state === 'idle' && (await hasDueOps())) {
      window.setTimeout(() => {
        void syncNow('followup')
      }, 1_200)
    }
  }
}

export function startSync(): () => void {
  if (started && cleanup) return cleanup
  started = true

  void (async () => {
    const last = await getMeta('sync.last')
    if (last) setSync({ lastSync: last })
    await refreshSyncCounts()
    await syncNow('start')
  })()

  const stopNetwork = onNetworkChange((online) => {
    if (online) void syncNow('network')
  })
  let stopResume: (() => void) | null = null
  if (Capacitor.isNativePlatform()) {
    void App.addListener('resume', () => {
      void syncNow('resume')
    }).then((handle) => {
      stopResume = () => {
        void handle.remove()
      }
    })
  }
  const onVisibility = () => {
    if (document.visibilityState === 'visible') void syncNow('visible')
  }
  document.addEventListener('visibilitychange', onVisibility)
  const interval = window.setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow('interval')
  }, 60_000)

  cleanup = () => {
    stopNetwork()
    stopResume?.()
    document.removeEventListener('visibilitychange', onVisibility)
    window.clearInterval(interval)
    cleanup = null
    started = false
  }
  return cleanup
}

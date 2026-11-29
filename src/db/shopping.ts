import type {
  CreateShoppingItemInput,
  ShoppingItem,
  UpdateShoppingItemInput,
} from '../domain/types'
import { normalizeTags } from '../domain/tags'
import { db, nowISO, type LocalShoppingItem } from './db'
import { effectiveShopping, mergedShoppingOverlay, shoppingFromCreate } from './mappers'
import { deleteOps, findOp, findOps, newOp, updateOp } from './outbox'
import { revisionEtag } from '../api/client'
import { requestSync } from '../sync/request'

export async function listLocalShopping(): Promise<ShoppingItem[]> {
  const rows = await db.shopping.toArray()
  return rows
    .map(effectiveShopping)
    .filter((item): item is ShoppingItem => Boolean(item))
}

export async function getLocalShoppingItem(id: string): Promise<ShoppingItem | null> {
  const row = await db.shopping.get(id)
  return row ? effectiveShopping(row) : null
}

export async function createShoppingLocal(
  input: CreateShoppingItemInput,
): Promise<ShoppingItem> {
  const item = await db.transaction('rw', db.shopping, db.outbox, async () => {
    const item = shoppingFromCreate(input)
    const now = nowISO()
    const row: LocalShoppingItem = {
      id: item.id,
      server: null,
      overlay: item,
      baseRevision: null,
      etag: null,
      hasPending: 1,
      updatedAt: now,
    }
    await db.shopping.put(row)
    await db.outbox.add(
      newOp({
        entity: 'shopping',
        type: 'create',
        entityId: item.id,
        payload: {
          id: item.id,
          text: input.text,
          tags: item.tags,
          details: item.details,
          due_date: item.due_date,
          quantity: item.quantity,
          unit: item.unit,
          price_minor: item.price_minor,
          purchased: item.purchased,
        },
      }),
    )
    return item
  })
  requestSync()
  return item
}

function sanitizeShoppingPatch(patch: UpdateShoppingItemInput): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (patch.text !== undefined) out.text = patch.text
  if (patch.tags !== undefined) out.tags = normalizeTags(patch.tags)
  if (patch.details !== undefined) out.details = patch.details.trim()
  if (patch.due_date !== undefined) out.due_date = patch.due_date || null
  if (patch.quantity !== undefined) out.quantity = patch.quantity
  if (patch.unit !== undefined) out.unit = patch.unit || null
  if (patch.price_minor !== undefined) out.price_minor = patch.price_minor ?? null
  if (patch.purchased !== undefined) out.purchased = patch.purchased
  return out
}

export async function updateShoppingLocal(
  id: string,
  patch: UpdateShoppingItemInput,
): Promise<ShoppingItem | null> {
  const updated = await db.transaction('rw', db.shopping, db.outbox, async () => {
    const row = await db.shopping.get(id)
    if (!row) return null
    if (await findOp('shopping', 'delete', id)) return effectiveShopping(row)

    const current = effectiveShopping(row)
    if (!current) return null
    const now = nowISO()
    const overlay = {
      ...row.overlay,
      ...mergedShoppingOverlay(current, patch as Record<string, unknown>, now),
    }
    const cleanPatch = sanitizeShoppingPatch(patch)

    const createOp = await findOp('shopping', 'create', id)
    if (createOp) {
      const payload = {
        ...(createOp.payload as CreateShoppingItemInput),
        id,
        text: typeof cleanPatch.text === 'string' ? cleanPatch.text : current.title,
        tags: overlay.tags ?? current.tags,
        details: overlay.details ?? current.details ?? '',
        due_date: overlay.due_date ?? null,
        quantity: overlay.quantity ?? current.quantity,
        unit: overlay.unit ?? null,
        price_minor: overlay.price_minor ?? null,
        purchased: overlay.purchased ?? current.purchased,
      }
      if (createOp.seq !== undefined) await updateOp(createOp.seq, { payload })
    } else {
      const purchaseOnly =
        patch.purchased !== undefined &&
        Object.keys(cleanPatch).every((key) => key === 'purchased')
      if (purchaseOnly) {
        const purchase = await findOp('shopping', 'purchase', id)
        if (purchase?.seq !== undefined) {
          await updateOp(purchase.seq, { purchased: patch.purchased })
        } else {
          await db.outbox.add(
            newOp({
              entity: 'shopping',
              type: 'purchase',
              entityId: id,
              baseRevision: row.baseRevision ?? current.revision,
              purchased: patch.purchased,
            }),
          )
        }
      } else {
        const update = await findOp('shopping', 'update', id)
        if (update?.seq !== undefined) {
          await updateOp(update.seq, {
            patch: { ...(update.patch ?? {}), ...cleanPatch },
          })
        } else {
          await db.outbox.add(
            newOp({
              entity: 'shopping',
              type: 'update',
              entityId: id,
              baseRevision: row.baseRevision ?? current.revision,
              patch: cleanPatch,
            }),
          )
        }
      }
    }

    const nextRow: LocalShoppingItem = {
      ...row,
      overlay,
      hasPending: 1,
      updatedAt: now,
    }
    await db.shopping.put(nextRow)
    return effectiveShopping(nextRow)
  })
  requestSync()
  return updated
}

export async function toggleShoppingPurchasedLocal(
  id: string,
): Promise<ShoppingItem | null> {
  const item = await getLocalShoppingItem(id)
  if (!item) return null
  return updateShoppingLocal(id, { purchased: !item.purchased })
}

export async function markShoppingPurchasedLocal(
  ids: string[],
  purchased: boolean,
): Promise<void> {
  for (const id of ids) {
    await updateShoppingLocal(id, { purchased })
  }
}

export async function deleteShoppingLocal(id: string): Promise<void> {
  await db.transaction('rw', db.shopping, db.outbox, async () => {
    const row = await db.shopping.get(id)
    if (!row) return
    if (row.server === null) {
      const ops = await findOps('shopping', id)
      await deleteOps(ops)
      await db.shopping.delete(id)
      return
    }

    const ops = await findOps('shopping', id)
    await deleteOps(ops.filter((op) => op.type !== 'delete'))
    if (!ops.some((op) => op.type === 'delete')) {
      await db.outbox.add(
        newOp({
          entity: 'shopping',
          type: 'delete',
          entityId: id,
          baseRevision: row.baseRevision ?? row.server.revision,
        }),
      )
    }
    await db.shopping.put({
      ...row,
      overlay: { ...row.overlay, deleted: true },
      hasPending: 1,
      updatedAt: nowISO(),
    })
  })
  requestSync()
}

export async function clearPurchasedLocal(): Promise<void> {
  await db.transaction('rw', db.shopping, db.outbox, async () => {
    const rows = await db.shopping.toArray()
    for (const row of rows) {
      const item = effectiveShopping(row)
      if (!item?.purchased) continue
      const ops = await findOps('shopping', row.id)
      await deleteOps(ops)
      await db.shopping.delete(row.id)
    }
    const existing = await db.outbox
      .where('entity')
      .equals('shopping')
      .filter((op) => op.type === 'clear_purchased')
      .first()
    if (!existing) {
      await db.outbox.add(
        newOp({
          entity: 'shopping',
          type: 'clear_purchased',
          entityId: 'all',
        }),
      )
    }
  })
  requestSync()
}

export async function applyServerShopping(
  item: ShoppingItem,
  options: { clearAll?: boolean; clearKeys?: string[] } = {},
): Promise<void> {
  const row = await db.shopping.get(item.id)
  let overlay: Partial<ShoppingItem> & { deleted?: boolean } = {}
  if (row && !options.clearAll) {
    overlay = { ...row.overlay }
    for (const key of options.clearKeys ?? []) {
      delete overlay[key as keyof ShoppingItem]
    }
  }
  const hasPending = Object.keys(overlay).length > 0
  await db.shopping.put({
    id: item.id,
    server: item,
    overlay,
    baseRevision: item.revision,
    etag: revisionEtag(item.revision),
    hasPending: hasPending ? 1 : 0,
    updatedAt: item.updated_at,
  })
}

export async function saveServerShopping(items: ShoppingItem[]): Promise<void> {
  await db.transaction('rw', db.shopping, async () => {
    for (const item of items) {
      const row = await db.shopping.get(item.id)
      if (row) {
        await db.shopping.put({
          ...row,
          server: item,
          baseRevision: item.revision,
          etag: revisionEtag(item.revision),
          updatedAt: item.updated_at,
        })
      } else {
        await db.shopping.put({
          id: item.id,
          server: item,
          overlay: {},
          baseRevision: item.revision,
          etag: revisionEtag(item.revision),
          hasPending: 0,
          updatedAt: item.updated_at,
        })
      }
    }
  })
}

export async function pruneShopping(serverIds: Set<string>): Promise<void> {
  await db.transaction('rw', db.shopping, db.outbox, async () => {
    const rows = await db.shopping.toArray()
    for (const row of rows) {
      if (serverIds.has(row.id)) continue
      if (row.server === null) continue
      if (row.hasPending) {
        const ops = await findOps('shopping', row.id)
        await deleteOps(ops)
      }
      await db.shopping.delete(row.id)
    }
  })
}

export async function removeShoppingLocal(id: string): Promise<void> {
  await db.transaction('rw', db.shopping, db.outbox, async () => {
    const ops = await findOps('shopping', id)
    await deleteOps(ops)
    await db.shopping.delete(id)
  })
}

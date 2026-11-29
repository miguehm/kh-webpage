import { db, type OutboxOp } from './db'

export async function findOps(entity: OutboxOp['entity'], entityId: string): Promise<OutboxOp[]> {
  return db.outbox
    .where('entity')
    .equals(entity)
    .filter((op) => op.entityId === entityId)
    .toArray()
}

export async function findOp(
  entity: OutboxOp['entity'],
  type: OutboxOp['type'],
  entityId: string,
): Promise<OutboxOp | undefined> {
  const ops = await findOps(entity, entityId)
  return ops.find((op) => op.type === type)
}

export async function addOp(op: Omit<OutboxOp, 'seq'>): Promise<number> {
  return db.outbox.add(op as OutboxOp)
}

export async function updateOp(seq: number, changes: Partial<OutboxOp>): Promise<void> {
  await db.outbox.update(seq, changes)
}

export async function deleteOp(op: OutboxOp): Promise<void> {
  if (op.seq !== undefined) await db.outbox.delete(op.seq)
}

export async function deleteOps(ops: OutboxOp[]): Promise<void> {
  const seqs = ops.map((op) => op.seq).filter((seq): seq is number => seq !== undefined)
  if (seqs.length) await db.outbox.bulkDelete(seqs)
}

export async function pendingOps(): Promise<OutboxOp[]> {
  return db.outbox.orderBy('seq').toArray()
}

export async function pendingCount(): Promise<number> {
  return db.outbox.count()
}

export async function clearEntityOps(entity: OutboxOp['entity'], entityId: string): Promise<void> {
  const ops = await findOps(entity, entityId)
  await deleteOps(ops)
}

export async function hasOp(
  entity: OutboxOp['entity'],
  type: OutboxOp['type'],
  entityId: string,
): Promise<boolean> {
  return Boolean(await findOp(entity, type, entityId))
}

export function newOp(
  base: Omit<OutboxOp, 'seq' | 'createdAt' | 'attempts' | 'nextAttemptAt'>,
): Omit<OutboxOp, 'seq'> {
  return {
    ...base,
    createdAt: Date.now(),
    attempts: 0,
    nextAttemptAt: 0,
  }
}

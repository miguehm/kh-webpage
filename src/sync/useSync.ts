import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'

export function usePendingCount(): number {
  return useLiveQuery(() => db.outbox.count(), [], 0) ?? 0
}

export function useConflictCount(): number {
  return useLiveQuery(() => db.conflicts.count(), [], 0) ?? 0
}

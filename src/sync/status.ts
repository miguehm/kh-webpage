import { create } from 'zustand'

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error' | 'auth'

interface SyncStore {
  state: SyncState
  pending: number
  conflicts: number
  lastSync: string | null
  error: string | null
  set: (patch: Partial<Omit<SyncStore, 'set'>>) => void
}

export const useSyncStore = create<SyncStore>((set) => ({
  state: 'idle',
  pending: 0,
  conflicts: 0,
  lastSync: null,
  error: null,
  set: (patch) => set(patch),
}))

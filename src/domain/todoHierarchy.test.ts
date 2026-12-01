import { describe, expect, it } from 'vitest'
import {
  childrenCounts,
  parentCandidates,
  progressFor,
  sortByPosition,
  subtaskTagsForCreate,
  visibleMoveTarget,
} from './todoHierarchy'
import type { Todo } from './types'

const todo = (id: string, overrides: Partial<Todo> = {}): Todo => ({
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

describe('todo hierarchy', () => {
  it('orders by position, never by done state', () => {
    const rows = [
      todo('open', { position: 1 }),
      todo('done', { position: 0, done: true }),
    ]
    expect(sortByPosition(rows).map((row) => row.id)).toEqual(['done', 'open'])
  })

  it('derives child counts locally and falls back to server counters', () => {
    const parent = todo('p', { children_total: 3, children_open: 2, children_done: 1 })
    expect(progressFor(parent, [])).toEqual({ total: 3, open: 2, done: 1 })
    expect(
      progressFor(parent, [
        todo('c1', { parent_id: 'p', done: true }),
        todo('c2', { parent_id: 'p' }),
      ]),
    ).toEqual({ total: 2, open: 1, done: 1 })
    expect(childrenCounts([todo('c3', { parent_id: 'q' })], 'p')).toEqual({
      total: 0,
      open: 0,
      done: 0,
    })
  })

  it('maps a visible neighbor to the full sibling destination', () => {
    const full = [
      todo('a', { position: 0 }),
      todo('hidden', { position: 1, done: true }),
      todo('c', { position: 2 }),
    ]
    const visible = [full[0], full[2]]
    expect(visibleMoveTarget(visible, full, 'c', -1)).toBe(0)
    expect(visibleMoveTarget(visible, full, 'a', 1)).toBe(2)
    expect(visibleMoveTarget(visible, full, 'a', -1)).toBeNull()
    expect(visibleMoveTarget(visible, full, 'c', 1)).toBeNull()
  })

  it('seeds subtask tags from the parent first, then the active filter', () => {
    const parent = todo('p', { tags: ['casa', 'urgente'] })
    expect(subtaskTagsForCreate(parent, 'semana')).toEqual(['casa', 'urgente', 'semana'])
    expect(subtaskTagsForCreate(parent, 'casa')).toEqual(['casa', 'urgente'])
    expect(subtaskTagsForCreate(parent, '  Casa ')).toEqual(['casa', 'urgente'])
    expect(
      subtaskTagsForCreate(
        todo('p', { tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'] }),
        'k',
      ),
    ).toHaveLength(10)
  })

  it('offers only valid top-level parents', () => {
    const rows = [
      todo('p', { position: 0 }),
      todo('full', { position: 1, children_total: 100 }),
      todo('other', { position: 2 }),
      todo('c', { parent_id: 'p', position: 0 }),
    ]
    expect(parentCandidates(rows, rows[0]).map((row) => row.id)).toEqual(['other'])
    expect(parentCandidates(rows, rows[3]).map((row) => row.id)).toEqual(['other'])
  })
})

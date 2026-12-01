import { describe, expect, it } from 'vitest'
import {
  computeShoppingCounts,
  computeShoppingFilterCounts,
  computeShoppingTotals,
  computeTodoCounts,
  computeTodoFilterCounts,
  defaultTagsForFilter,
  filterShopping,
  filterTodos,
  groupShoppingByTag,
  sortTodos,
  UNTAGGED_TAG,
} from './selectors'
import type { ShoppingItem, Todo } from './types'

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

const shopping = (id: string, overrides: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id,
  title: id,
  tags: [],
  quantity: 1,
  currency: 'MXN',
  purchased: false,
  created_at: '2026-11-29T10:00:00Z',
  updated_at: '2026-11-29T10:00:00Z',
  purchased_at: null,
  revision: 1,
  ...overrides,
})

describe('selectors', () => {
  it('computes todo counts and due filters', () => {
    const todos = [
      todo('a', { due_date: '2026-11-28' }),
      todo('b', { due_date: '2026-11-30' }),
      todo('c', { due_date: '2026-12-01' }),
      todo('d', { done: true }),
    ]
    const counts = computeTodoCounts(todos, { today: '2026-11-29', dueDays: 3 })
    expect(counts).toMatchObject({ open: 3, done: 1, total: 4, overdue: 1, due_soon: 2 })
    expect(filterTodos(todos, { status: 'overdue' }).map((t) => t.id)).toEqual(['a'])
    expect(filterTodos(todos, { status: 'due_soon' }).map((t) => t.id)).toEqual(['b', 'c'])
  })

  it('counts filter chips over the current tag and search, including done tasks', () => {
    const todos = [
      todo('a', { tags: ['casa'], due_date: '2026-11-28' }),
      todo('b', { tags: ['casa'], done: true, title: 'hecha' }),
      todo('c', { tags: ['trabajo'], due_date: '2026-11-30' }),
    ]
    const counts = computeTodoFilterCounts(todos, { tag: 'casa' })
    expect(counts).toMatchObject({ open: 1, done: 1, total: 2, overdue: 1, due_soon: 0 })
    expect(computeTodoFilterCounts(todos, { query: 'hecha' })).toMatchObject({
      open: 0,
      done: 1,
      total: 1,
    })
  })

  it('derives shopping counts from the active tag and search', () => {
    const items = [
      shopping('a', { tags: ['test'], price_minor: 100 }),
      shopping('b', { tags: ['test'], purchased: true, price_minor: 200 }),
      shopping('c', { tags: ['other'], price_minor: 300 }),
    ]
    expect(computeShoppingFilterCounts(items, { tag: 'test' })).toMatchObject({
      open: 1,
      purchased: 1,
      total: 2,
    })
    expect(computeShoppingFilterCounts(items, { query: 'a' })).toMatchObject({
      open: 1,
      total: 1,
    })
    expect(computeShoppingFilterCounts(items, { query: 'missing' })).toMatchObject({
      open: 0,
      total: 0,
    })
  })

  it('derives the tags of a new item from the active filter', () => {
    expect(defaultTagsForFilter(null)).toEqual([])
    expect(defaultTagsForFilter(undefined)).toEqual([])
    expect(defaultTagsForFilter(UNTAGGED_TAG)).toEqual([])
    expect(defaultTagsForFilter('frescos')).toEqual(['frescos'])
    expect(defaultTagsForFilter(' Frescos ')).toEqual(['frescos'])
  })

  it('keeps children out of the root list and scopes counts to a parent', () => {
    const todos = [
      todo('root', { position: 0 }),
      todo('child-open', { parent_id: 'root', position: 1 }),
      todo('child-done', { parent_id: 'root', position: 0, done: true }),
      todo('other-root', { position: 1 }),
    ]
    expect(filterTodos(todos, { status: 'all' }).map((row) => row.id)).toEqual([
      'root',
      'other-root',
    ])
    expect(
      sortTodos(filterTodos(todos, { status: 'all', parentId: 'root' })).map(
        (row) => row.id,
      ),
    ).toEqual(['child-done', 'child-open'])
    expect(computeTodoFilterCounts(todos, { parentId: 'root' })).toMatchObject({
      open: 1,
      done: 1,
      total: 2,
    })
  })

  it('sorts todo rows by manual position instead of due date', () => {
    const todos = [
      todo('later', { position: 1, due_date: '2026-11-29' }),
      todo('first', { position: 0, due_date: '2026-12-30' }),
    ]
    expect(sortTodos(todos).map((row) => row.id)).toEqual(['first', 'later'])
  })

  it('computes shopping counts and MXN totals', () => {
    const items = [
      shopping('a', { price_minor: 480, tags: ['lacteos'] }),
      shopping('b', { price_minor: 350, tags: ['frescos'] }),
      shopping('c', { purchased: true, price_minor: 899, tags: ['limpieza'] }),
      shopping('d'),
    ]
    const counts = computeShoppingCounts(items, { today: '2026-11-29', dueDays: 3 })
    const totals = computeShoppingTotals(items)
    expect(counts).toMatchObject({ open: 3, purchased: 1, total: 4 })
    expect(totals).toEqual({
      currency: 'MXN',
      open_minor: 830,
      purchased_minor: 899,
      total_minor: 1729,
      unpriced_open: 1,
    })
    expect(filterShopping(items, { status: 'purchased' }).map((item) => item.id)).toEqual(['c'])
    expect(filterShopping(items, { status: 'all', tag: UNTAGGED_TAG }).map((item) => item.id)).toEqual(['d'])
    expect(filterTodos([todo('x'), todo('y', { tags: ['casa'] })], { status: 'all', tag: UNTAGGED_TAG }).map((t) => t.id)).toEqual(['x'])
    expect(groupShoppingByTag(items).map((group) => group.tag)).toEqual([
      'frescos',
      'lacteos',
      'limpieza',
      '',
    ])
  })
})

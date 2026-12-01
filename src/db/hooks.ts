import { useLiveQuery } from 'dexie-react-hooks'
import type { ShoppingItem, Todo } from '../domain/types'
import { db } from './db'
import { effectiveShopping, effectiveTodo } from './mappers'
import { getMeta } from './meta'

export type TodoView = Todo & { hasPending: boolean }
export type ShoppingView = ShoppingItem & { hasPending: boolean }

export function useLocalTodos(): TodoView[] | undefined {
  return useLiveQuery(async () => {
    const rows = await db.todos.toArray()
    return rows
      .map((row) => {
        const todo = effectiveTodo(row)
        return todo ? { ...todo, hasPending: Boolean(row.hasPending) } : null
      })
      .filter((todo): todo is TodoView => Boolean(todo))
  }, [])
}

/**
 * hnmd 2.0.0 introduced parent_id/position. Before the first pull the schema
 * is unknown; assume the current backend and let an old server respond with a
 * normal validation error if the user tries a hierarchy action.
 */
export function useTodoHierarchySupported(): boolean {
  const schema = useLiveQuery(() => getMeta('todos.schema'), [])
  if (schema === null || schema === undefined) return true
  return Number(schema) >= 2
}

export function useLocalShopping(): ShoppingView[] | undefined {
  return useLiveQuery(async () => {
    const rows = await db.shopping.toArray()
    return rows
      .map((row) => {
        const item = effectiveShopping(row)
        return item ? { ...item, hasPending: Boolean(row.hasPending) } : null
      })
      .filter((item): item is ShoppingView => Boolean(item))
  }, [])
}

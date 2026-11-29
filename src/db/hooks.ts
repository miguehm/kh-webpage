import { useLiveQuery } from 'dexie-react-hooks'
import type { ShoppingItem, Todo } from '../domain/types'
import { db } from './db'
import { effectiveShopping, effectiveTodo } from './mappers'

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

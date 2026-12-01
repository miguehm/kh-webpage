import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  CornerLeftUp,
  ListPlus,
  ListTree,
  Pencil,
  Trash2,
} from 'lucide-react'
import {
  TodoChildLimitError,
  TodoHasChildrenError,
  deleteTodoLocal,
  moveTodoByVisible,
  moveTodoLocal,
  restoreTodoLocal,
  toggleTodoDoneLocal,
} from '../../db/todos'
import type { TodoView } from '../../db/hooks'
import { MAX_SUBTASKS, childrenCounts, isRoot, progressFor } from '../../domain/todoHierarchy'
import type { TodoActionItem } from './TodoActionsMenu'

interface RowHandlers {
  onEdit: (todo: TodoView) => void
  onPickParent: (todo: TodoView) => void
  onAddSubtask?: (todo: TodoView) => void
  onOpenSubtasks?: (todo: TodoView) => void
}

/**
 * Task mutations and the row menu shared by `/todos` and `/todos/:id`.
 * `visible` is the filtered, ordered list the user sees: moves are computed
 * against it (AGENTS.md invariant 4).
 */
export function useTodoActions({
  todos,
  visible,
  hierarchy,
  onDeleted,
}: {
  todos: TodoView[] | undefined
  visible: TodoView[]
  hierarchy: boolean
  onDeleted?: () => void
}) {
  const { t } = useTranslation()
  const all = todos ?? []

  const actionError = (error: unknown) => {
    if (error instanceof TodoChildLimitError) return t('todos.toasts.childLimit')
    if (error instanceof TodoHasChildrenError) return t('todos.toasts.hasChildren')
    return error instanceof Error ? error.message : t('todos.toasts.updateFailed')
  }
  const fail = (error: unknown) => {
    toast.error(actionError(error))
  }

  const toggle = (todo: TodoView) => {
    void toggleTodoDoneLocal(todo.id).catch(fail)
  }

  // The new order is visible in place, so a successful move is silent.
  const moveBy = (todo: TodoView, delta: -1 | 1) => {
    void moveTodoByVisible(todo.id, delta, visible).catch(fail)
  }

  // Moving under another parent removes the row from view: confirm it.
  const moveUnder = (todo: TodoView, parentId: string) => {
    const position = childrenCounts(all, parentId).total
    void moveTodoLocal(todo.id, { parent_id: parentId, position })
      .then((moved) => {
        if (moved) toast.success(t('todos.toasts.movedUnder'))
      })
      .catch(fail)
  }

  const makeTopLevel = (todo: TodoView) => {
    const roots = all.filter(isRoot)
    void moveTodoLocal(todo.id, { parent_id: null, position: roots.length })
      .then((moved) => {
        if (moved) toast.success(t('todos.toasts.madeTopLevel'))
      })
      .catch(fail)
  }

  const remove = (todo: TodoView) => {
    if (progressFor(todo, all).total > 0) {
      toast.error(t('todos.toasts.hasChildren'))
      return
    }
    const snapshot = todo
    void deleteTodoLocal(todo.id)
      .then(() => {
        onDeleted?.()
        toast(t('todos.toasts.deleted'), {
          action: {
            label: t('common.undo'),
            onClick: () => {
              void restoreTodoLocal(snapshot).catch(fail)
            },
          },
        })
      })
      .catch(fail)
  }

  const rowActions = (todo: TodoView, handlers: RowHandlers): TodoActionItem[] => {
    const items: TodoActionItem[] = []
    if (hierarchy) {
      const root = isRoot(todo)
      const progress = progressFor(todo, all)
      if (root && progress.total > 0 && handlers.onOpenSubtasks) {
        items.push({
          id: 'open-subtasks',
          label: t('todos.actions.openSubtasks', { count: progress.total }),
          icon: <ListTree aria-hidden className="h-4 w-4" />,
          onSelect: () => handlers.onOpenSubtasks?.(todo),
        })
      }
      if (root && handlers.onAddSubtask) {
        items.push({
          id: 'add-subtask',
          label: t('todos.actions.addSubtask'),
          icon: <ListPlus aria-hidden className="h-4 w-4" />,
          disabled: progress.total >= MAX_SUBTASKS,
          onSelect: () => handlers.onAddSubtask?.(todo),
        })
      }
      // Always present; the edge (or a single-row list) disables them.
      const index = visible.findIndex((candidate) => candidate.id === todo.id)
      items.push(
        {
          id: 'move-up',
          label: t('todos.actions.moveUp'),
          icon: <ArrowUp aria-hidden className="h-4 w-4" />,
          disabled: index <= 0,
          onSelect: () => moveBy(todo, -1),
        },
        {
          id: 'move-down',
          label: t('todos.actions.moveDown'),
          icon: <ArrowDown aria-hidden className="h-4 w-4" />,
          disabled: index < 0 || index >= visible.length - 1,
          onSelect: () => moveBy(todo, 1),
        },
      )
      if (root && progress.total === 0) {
        items.push({
          id: 'make-subtask',
          label: t('todos.actions.makeSubtask'),
          icon: <ListTree aria-hidden className="h-4 w-4" />,
          onSelect: () => handlers.onPickParent(todo),
        })
      }
      if (!root) {
        items.push(
          {
            id: 'change-parent',
            label: t('todos.actions.changeParent'),
            icon: <ListTree aria-hidden className="h-4 w-4" />,
            onSelect: () => handlers.onPickParent(todo),
          },
          {
            id: 'make-top-level',
            label: t('todos.actions.makeTopLevel'),
            icon: <CornerLeftUp aria-hidden className="h-4 w-4" />,
            onSelect: () => makeTopLevel(todo),
          },
        )
      }
    }
    items.push(
      {
        id: 'edit',
        label: t('todos.actions.edit'),
        icon: <Pencil aria-hidden className="h-4 w-4" />,
        onSelect: () => handlers.onEdit(todo),
      },
      {
        id: 'delete',
        label: t('todos.actions.delete'),
        icon: <Trash2 aria-hidden className="h-4 w-4" />,
        destructive: true,
        onSelect: () => remove(todo),
      },
    )
    return items
  }

  return { toggle, moveBy, moveUnder, makeTopLevel, remove, rowActions }
}

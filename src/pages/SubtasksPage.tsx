import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ListTodo,
  ListTree,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FilterToolbar } from '../components/layout/FilterToolbar'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Skeleton } from '../components/ui/skeleton'
import { SubtaskPickerSheet } from '../features/todos/SubtaskPickerSheet'
import { TodoActionsMenu, type TodoActionItem } from '../features/todos/TodoActionsMenu'
import { TodoDetailSheet } from '../features/todos/TodoDetailSheet'
import { TodoEditorSheet } from '../features/todos/TodoEditorSheet'
import { TodoRow } from '../features/todos/TodoRow'
import {
  TodoChildLimitError,
  TodoHasChildrenError,
  deleteTodoLocal,
  moveTodoByVisible,
  moveTodoLocal,
  restoreTodoLocal,
  toggleTodoDoneLocal,
} from '../db/todos'
import { useLocalTodos, useTodoHierarchySupported, type TodoView } from '../db/hooks'
import {
  computeTodoCounts,
  filterTodos,
  sortTodos,
} from '../domain/selectors'
import {
  MAX_SUBTASKS,
  childrenCounts,
  childrenOf,
  parentCandidates,
  progressFor,
  sortByPosition,
  subtaskTagsForCreate,
} from '../domain/todoHierarchy'

type ScopeStatus = 'all' | 'open' | 'done' | 'due_soon' | 'overdue'

const scopeFilters: Array<{ id: ScopeStatus; labelKey: string }> = [
  { id: 'all', labelKey: 'common.all' },
  { id: 'open', labelKey: 'todos.filters.open' },
  { id: 'done', labelKey: 'todos.filters.done' },
  { id: 'due_soon', labelKey: 'todos.filters.dueSoon' },
  { id: 'overdue', labelKey: 'todos.filters.overdue' },
]

export function SubtasksPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { taskId = '' } = useParams()
  const todos = useLocalTodos()
  const hierarchy = useTodoHierarchySupported()
  const [status, setStatus] = useState<ScopeStatus>('all')
  const [query, setQuery] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<TodoView | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerTask, setPickerTask] = useState<TodoView | null>(null)

  const parent = useMemo(
    () => todos?.find((todo) => todo.id === taskId) ?? null,
    [todos, taskId],
  )
  const children = useMemo(
    () => (parent ? sortByPosition(childrenOf(todos ?? [], parent.id)) : []),
    [todos, parent],
  )
  const counts = useMemo(() => computeTodoCounts(children), [children])
  const selected = useMemo(
    () => todos?.find((todo) => todo.id === detailId) ?? null,
    [todos, detailId],
  )

  useEffect(() => {
    setStatus('all')
    setQuery('')
    setEditing(null)
    setEditorOpen(false)
    setDetailOpen(false)
    setDetailId(null)
    setPickerOpen(false)
    setPickerTask(null)
  }, [taskId])

  useEffect(() => {
    if (todos === undefined) return
    if (!hierarchy) {
      navigate('/todos', { replace: true })
      return
    }
    if (!parent) {
      toast.error(t('todos.scope.missing'))
      navigate('/todos', { replace: true })
      return
    }
    // Only a top-level task owns a subtask scope. A deep link to a child opens
    // its real parent scope instead of offering a forbidden grandchild.
    if (parent.parent_id != null) {
      navigate(`/todos/${parent.parent_id}`, { replace: true })
    }
  }, [todos, parent, navigate, t, hierarchy])

  useEffect(() => {
    if (detailOpen && detailId && todos && !selected) setDetailOpen(false)
  }, [detailOpen, detailId, todos, selected])

  const statuses = useMemo(
    () =>
      scopeFilters.map((filter) => ({
        id: filter.id,
        label: t(filter.labelKey),
        count:
          filter.id === 'all'
            ? counts.total
            : filter.id === 'open'
              ? counts.open
              : filter.id === 'done'
                ? counts.done
                : filter.id === 'due_soon'
                  ? counts.due_soon
                  : counts.overdue,
      })),
    [counts, t],
  )

  const visible = useMemo(
    () =>
      sortTodos(
        filterTodos(todos ?? [], {
          parentId: taskId,
          status,
          query,
        }),
      ),
    [todos, taskId, status, query],
  )

  const openNew = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const editTodo = (todo: TodoView) => {
    setDetailOpen(false)
    setEditing(todo)
    setEditorOpen(true)
  }

  const actionError = (error: unknown) => {
    if (error instanceof TodoChildLimitError) return t('todos.toasts.childLimit')
    if (error instanceof TodoHasChildrenError) return t('todos.toasts.hasChildren')
    return error instanceof Error ? error.message : t('todos.toasts.updateFailed')
  }

  const toggle = (todo: TodoView) => {
    void toggleTodoDoneLocal(todo.id).catch((error: unknown) => {
      toast.error(actionError(error))
    })
  }

  const moveBy = (todo: TodoView, delta: -1 | 1) => {
    void moveTodoByVisible(todo.id, delta, visible)
      .then((moved) => {
        if (moved) toast.success(t('todos.toasts.moved'))
      })
      .catch((error: unknown) => {
        toast.error(actionError(error))
      })
  }

  const changeParent = (todo: TodoView, parentId: string) => {
    const position = childrenCounts(todos ?? [], parentId).total
    void moveTodoLocal(todo.id, { parent_id: parentId, position })
      .then((moved) => {
        if (moved) toast.success(t('todos.toasts.movedUnder'))
      })
      .catch((error: unknown) => {
        toast.error(actionError(error))
      })
  }

  const makeTopLevel = (todo: TodoView) => {
    const roots = (todos ?? []).filter((candidate) => candidate.parent_id == null)
    void moveTodoLocal(todo.id, { parent_id: null, position: roots.length })
      .then((moved) => {
        if (moved) toast.success(t('todos.toasts.moved'))
      })
      .catch((error: unknown) => {
        toast.error(actionError(error))
      })
  }

  const removeTodo = (todo: TodoView) => {
    const snapshot = todo
    if (progressFor(todo, todos ?? []).total > 0) {
      toast.error(t('todos.toasts.hasChildren'))
      return
    }
    void deleteTodoLocal(todo.id)
      .then(() => {
        setDetailOpen(false)
        toast(t('todos.toasts.deleted'), {
          action: {
            label: t('common.undo'),
            onClick: () => {
              void restoreTodoLocal(snapshot).catch((error: unknown) => {
                toast.error(actionError(error))
              })
            },
          },
        })
      })
      .catch((error: unknown) => {
        toast.error(actionError(error))
      })
  }

  const openPicker = (todo: TodoView) => {
    setPickerTask(todo)
    setPickerOpen(true)
  }

  const rowActions = (todo: TodoView): TodoActionItem[] => {
    const items: TodoActionItem[] = []
    if (hierarchy) {
      if (children.length > 1) {
        const index = visible.findIndex((candidate) => candidate.id === todo.id)
        items.push(
          {
            id: 'move-up',
            label: t('todos.actions.moveUp'),
            icon: <ArrowUp className="h-4 w-4" />,
            disabled: index <= 0,
            onSelect: () => moveBy(todo, -1),
          },
          {
            id: 'move-down',
            label: t('todos.actions.moveDown'),
            icon: <ArrowDown className="h-4 w-4" />,
            disabled: index < 0 || index >= visible.length - 1,
            onSelect: () => moveBy(todo, 1),
          },
        )
      }
      items.push(
        {
          id: 'change-parent',
          label: t('todos.actions.changeParent'),
          icon: <ListTree className="h-4 w-4" />,
          onSelect: () => openPicker(todo),
        },
        {
          id: 'make-top-level',
          label: t('todos.actions.makeTopLevel'),
          icon: <ArrowUp className="h-4 w-4" />,
          onSelect: () => makeTopLevel(todo),
        },
      )
    }
    items.push(
      {
        id: 'edit',
        label: t('todos.actions.edit'),
        icon: <Pencil className="h-4 w-4" />,
        onSelect: () => editTodo(todo),
      },
      {
        id: 'delete',
        label: t('todos.actions.delete'),
        icon: <Trash2 className="h-4 w-4" />,
        destructive: true,
        onSelect: () => removeTodo(todo),
      },
    )
    return items
  }

  if (todos === undefined) {
    return (
      <>
        <PageHeader
          eyebrow={t('todos.scope.eyebrow', { done: 0, total: 0 })}
          title={t('todos.scope.newSubtask')}
          leading={
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('todos.scope.back')}
              onClick={() => navigate('/todos')}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          }
        />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      </>
    )
  }

  if (!parent) return null

  const hasFilters = status !== 'all' || query !== ''

  return (
    <>
      <PageHeader
        eyebrow={t('todos.scope.eyebrow', { done: counts.done, total: counts.total })}
        title={parent.title}
        leading={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('todos.scope.back')}
            onClick={() => navigate('/todos')}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        }
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={openNew}
            disabled={
              Math.max(counts.total, parent.children_total ?? 0) >= MAX_SUBTASKS
            }
          >
            <Plus className="h-4 w-4" />
            {t('todos.scope.newSubtask')}
          </Button>
        }
      />
      <SyncStatus />

      <FilterToolbar<ScopeStatus>
        search={query}
        onSearch={setQuery}
        searchPlaceholder={t('todos.searchPlaceholder')}
        statuses={statuses}
        status={status}
        onStatus={setStatus}
        tags={[]}
        tag={null}
        onTag={() => undefined}
        hasUntagged={false}
        showTags={false}
        active={hasFilters}
        onReset={() => {
          setStatus('all')
          setQuery('')
        }}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={<ListTodo className="h-6 w-6" />}
          title={hasFilters ? t('todos.scope.noResultsTitle') : t('todos.scope.emptyTitle')}
          description={
            hasFilters
              ? t('todos.scope.noResultsDescription')
              : t('todos.scope.emptyDescription')
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setStatus('all')
                  setQuery('')
                }}
              >
                {t('common.clear')}
              </Button>
            ) : (
              <Button onClick={openNew}>
                <Plus className="h-4 w-4" />
                {t('todos.scope.addSubtask')}
              </Button>
            )
          }
        />
      ) : (
        <section className="rounded-xl border border-border bg-card px-4 shadow-sm">
          {visible.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              onToggle={() => toggle(todo)}
              onOpen={() => {
                setDetailId(todo.id)
                setDetailOpen(true)
              }}
              actions={<TodoActionsMenu items={rowActions(todo)} />}
            />
          ))}
        </section>
      )}

      <TodoDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        todo={selected}
        onEdit={() => selected && editTodo(selected)}
        onToggle={() => selected && toggle(selected)}
        onDelete={() => selected && removeTodo(selected)}
      />

      <TodoEditorSheet
        open={editorOpen}
        onOpenChange={setEditorOpen}
        todo={editing}
        parent={editing ? null : parent}
        initialTags={editing ? [] : subtaskTagsForCreate(parent)}
        childrenTotal={editing ? progressFor(editing, todos ?? []).total : 0}
      />

      <SubtaskPickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title={t('todos.picker.changeTitle')}
        candidates={pickerTask ? parentCandidates(todos ?? [], pickerTask) : []}
        todos={todos ?? []}
        onPick={(parentId) => {
          const task = pickerTask
          setPickerOpen(false)
          if (task) changeParent(task, parentId)
        }}
      />
    </>
  )
}

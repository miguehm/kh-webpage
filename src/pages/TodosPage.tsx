import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowDown,
  ArrowUp,
  ListPlus,
  ListTodo,
  ListTree,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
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
  computeTodoFilterCounts,
  defaultTagsForFilter,
  filterTodos,
  sortTodos,
} from '../domain/selectors'
import {
  MAX_SUBTASKS,
  childrenCounts,
  isRoot,
  parentCandidates,
  progressFor,
  sortByPosition,
  subtaskTagsForCreate,
} from '../domain/todoHierarchy'
import { usePersistedFilters } from '../lib/usePersistedFilters'

type TodoStatus = 'open' | 'done' | 'due_soon' | 'overdue'

const filtersList: Array<{ id: TodoStatus; labelKey: string }> = [
  { id: 'open', labelKey: 'todos.filters.open' },
  { id: 'done', labelKey: 'todos.filters.done' },
  { id: 'due_soon', labelKey: 'todos.filters.dueSoon' },
  { id: 'overdue', labelKey: 'todos.filters.overdue' },
]

export function TodosPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const todos = useLocalTodos()
  const hierarchy = useTodoHierarchySupported()
  const [filters, setFilters] = usePersistedFilters<TodoStatus>(
    'kh.filters.todos.v1',
    ['open', 'done', 'due_soon', 'overdue'],
    'open',
  )
  const { status, tag } = filters
  const inheritedTag = defaultTagsForFilter(tag)[0] ?? null
  const [query, setQuery] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<TodoView | null>(null)
  const [editorParent, setEditorParent] = useState<TodoView | null>(null)
  const [editorInitialTags, setEditorInitialTags] = useState<string[]>([])
  const [detailOpen, setDetailOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerTask, setPickerTask] = useState<TodoView | null>(null)
  const [searchParams] = useSearchParams()
  const newParam = searchParams.get('new')

  const roots = useMemo(() => (todos ?? []).filter(isRoot), [todos])
  const orderedRoots = useMemo(() => sortByPosition(roots), [roots])

  const selected = useMemo(
    () => todos?.find((todo) => todo.id === detailId) ?? null,
    [todos, detailId],
  )
  const selectedProgress = useMemo(
    () => (selected ? progressFor(selected, todos ?? []) : undefined),
    [selected, todos],
  )

  useEffect(() => {
    if (newParam === '1') {
      setEditing(null)
      setEditorParent(null)
      setEditorInitialTags(inheritedTag ? [inheritedTag] : [])
      setEditorOpen(true)
    }
  }, [newParam, inheritedTag])

  useEffect(() => {
    if (detailOpen && detailId && todos && !selected) setDetailOpen(false)
  }, [detailOpen, detailId, todos, selected])

  const filterCounts = useMemo(
    () => computeTodoFilterCounts(roots, { tag, query }),
    [roots, tag, query],
  )
  const statuses = useMemo(
    () =>
      filtersList.map((filter) => ({
        id: filter.id,
        label: t(filter.labelKey),
        count: filterCounts[filter.id],
      })),
    [filterCounts, t],
  )
  const visible = useMemo(
    () =>
      sortTodos(
        filterTodos(roots, {
          status,
          tag,
          query,
        }),
        hierarchy ? 'position' : 'due',
      ),
    [roots, status, tag, query, hierarchy],
  )
  const tags = useMemo(() => {
    const seen = new Set<string>()
    for (const todo of roots) for (const item of todo.tags) seen.add(item)
    return [...seen].sort((a, b) => a.localeCompare(b, 'es'))
  }, [roots])
  const hasUntagged = useMemo(() => roots.some((todo) => todo.tags.length === 0), [roots])

  const openNew = () => {
    setEditing(null)
    setEditorParent(null)
    setEditorInitialTags(inheritedTag ? [inheritedTag] : [])
    setEditorOpen(true)
  }

  const openSubtask = (parent: TodoView) => {
    setEditing(null)
    setEditorParent(parent)
    setEditorInitialTags(subtaskTagsForCreate(parent, inheritedTag))
    setEditorOpen(true)
  }

  const editTodo = (todo: TodoView) => {
    setDetailOpen(false)
    setEditing(todo)
    setEditorParent(null)
    setEditorInitialTags([])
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

  const moveUnder = (todo: TodoView, parentId: string) => {
    const position = childrenCounts(todos ?? [], parentId).total
    void moveTodoLocal(todo.id, { parent_id: parentId, position })
      .then((moved) => {
        if (moved) toast.success(t('todos.toasts.movedUnder'))
      })
      .catch((error: unknown) => {
        toast.error(actionError(error))
      })
  }

  const removeTodo = (todo: TodoView) => {
    const snapshot = todo
    const progress = progressFor(todo, todos ?? [])
    if (progress.total > 0) {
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
    const progress = progressFor(todo, todos ?? [])
    const items: TodoActionItem[] = []
    if (hierarchy) {
      if (progress.total > 0) {
        items.push({
          id: 'open-subtasks',
          label: t('todos.actions.openSubtasks', { count: progress.total }),
          icon: <ListTree className="h-4 w-4" />,
          onSelect: () => navigate(`/todos/${todo.id}`),
        })
      }
      items.push({
        id: 'add-subtask',
        label: t('todos.actions.addSubtask'),
        icon: <ListPlus className="h-4 w-4" />,
        disabled: progress.total >= MAX_SUBTASKS,
        onSelect: () => openSubtask(todo),
      })
      if (orderedRoots.length > 1) {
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
      if (progress.total === 0) {
        items.push({
          id: 'make-subtask',
          label: t('todos.actions.makeSubtask'),
          icon: <ListTree className="h-4 w-4" />,
          onSelect: () => openPicker(todo),
        })
      }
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

  return (
    <>
      <PageHeader
        eyebrow={
          filterCounts.open > 0 || query !== '' || tag !== null
            ? t('todos.eyebrowOpen', { count: filterCounts.open })
            : t('todos.allDone')
        }
        title={t('todos.title')}
        actions={
          <Button size="sm" variant="outline" onClick={openNew}>
            <Plus className="h-4 w-4" />
            {t('todos.newTask')}
          </Button>
        }
      />
      <SyncStatus />

      <FilterToolbar<TodoStatus>
        search={query}
        onSearch={setQuery}
        searchPlaceholder={t('todos.searchPlaceholder')}
        statuses={statuses}
        status={status}
        onStatus={(next) => setFilters((current) => ({ ...current, status: next }))}
        tags={tags}
        tag={tag}
        onTag={(next) => setFilters((current) => ({ ...current, tag: next }))}
        hasUntagged={hasUntagged}
        active={status !== 'open' || tag !== null || query !== ''}
        onReset={() => {
          setFilters({ status: 'open', tag: null })
          setQuery('')
        }}
      />

      {todos === undefined ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ListTodo className="h-6 w-6" />}
          title={
            query || tag
              ? t('todos.empty.noResultsTitle')
              : status === 'done'
                ? t('todos.empty.doneTitle')
                : status === 'overdue'
                  ? t('todos.empty.overdueTitle')
                  : status === 'due_soon'
                    ? t('todos.empty.dueSoonTitle')
                    : t('todos.empty.openTitle')
          }
          description={
            query || tag
              ? t('todos.empty.noResultsDescription')
              : t('todos.empty.openDescription')
          }
          action={
            !query && !tag ? (
              <Button onClick={openNew}>
                <Plus className="h-4 w-4" />
                {t('todos.newTask')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="rounded-xl border border-border bg-card px-4 shadow-sm">
          {visible.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              progress={hierarchy ? progressFor(todo, todos ?? []) : undefined}
              onToggle={() => toggle(todo)}
              onOpen={() => {
                setDetailId(todo.id)
                setDetailOpen(true)
              }}
              onOpenSubtasks={
                hierarchy
                  ? () => navigate(`/todos/${todo.id}`)
                  : undefined
              }
              actions={<TodoActionsMenu items={rowActions(todo)} />}
            />
          ))}
        </section>
      )}

      <TodoDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        todo={selected}
        progress={selectedProgress}
        onOpenSubtasks={
          selected && selectedProgress && selectedProgress.total > 0
            ? () => {
                setDetailOpen(false)
                navigate(`/todos/${selected.id}`)
              }
            : undefined
        }
        onEdit={() => selected && editTodo(selected)}
        onToggle={() => selected && toggle(selected)}
        onDelete={() => selected && removeTodo(selected)}
      />

      <TodoEditorSheet
        open={editorOpen}
        onOpenChange={setEditorOpen}
        todo={editing}
        parent={editorParent}
        initialTag={inheritedTag}
        initialTags={editorInitialTags}
        childrenTotal={editing ? progressFor(editing, todos ?? []).total : 0}
      />

      <SubtaskPickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title={t('todos.picker.title')}
        candidates={pickerTask ? parentCandidates(todos ?? [], pickerTask) : []}
        todos={todos ?? []}
        onPick={(parentId) => {
          const task = pickerTask
          setPickerOpen(false)
          if (task) moveUnder(task, parentId)
        }}
      />
    </>
  )
}

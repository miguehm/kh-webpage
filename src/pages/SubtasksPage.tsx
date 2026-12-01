import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ListTodo, Plus } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FilterToolbar } from '../components/layout/FilterToolbar'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { IconButton } from '../components/ui/icon-button'
import { Skeleton } from '../components/ui/skeleton'
import { SubtaskPickerSheet } from '../features/todos/SubtaskPickerSheet'
import { TodoActionsMenu } from '../features/todos/TodoActionsMenu'
import { TodoDetailSheet } from '../features/todos/TodoDetailSheet'
import { TodoEditorSheet } from '../features/todos/TodoEditorSheet'
import { TodoRow } from '../features/todos/TodoRow'
import { todoStatusOptions, type TodoStatus } from '../features/todos/todoFilters'
import { useTodoActions } from '../features/todos/useTodoActions'
import { useLocalTodos, useTodoHierarchySupported, type TodoView } from '../db/hooks'
import { computeTodoCounts, filterTodos, sortTodos } from '../domain/selectors'
import {
  MAX_SUBTASKS,
  childrenOf,
  parentCandidates,
  progressFor,
  subtaskTagsForCreate,
} from '../domain/todoHierarchy'

// The scope is a checklist of its parent: it opens on "All" and is not persisted.
const SCOPE_DEFAULT_STATUS: TodoStatus = 'all'

export function SubtasksPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { taskId = '' } = useParams()
  const todos = useLocalTodos()
  const hierarchy = useTodoHierarchySupported()
  const [status, setStatus] = useState<TodoStatus>(SCOPE_DEFAULT_STATUS)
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
    () => (parent ? childrenOf(todos ?? [], parent.id) : []),
    [todos, parent],
  )
  const counts = useMemo(() => computeTodoCounts(children), [children])
  const selected = useMemo(
    () => todos?.find((todo) => todo.id === detailId) ?? null,
    [todos, detailId],
  )

  useEffect(() => {
    setStatus(SCOPE_DEFAULT_STATUS)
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

  const statuses = useMemo(() => {
    const scoped = query.trim()
      ? computeTodoCounts(filterTodos(children, { parentId: taskId, status: 'all', query }))
      : counts
    return todoStatusOptions(t, scoped)
  }, [children, counts, query, taskId, t])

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

  const actions = useTodoActions({
    todos,
    visible,
    hierarchy,
    onDeleted: () => setDetailOpen(false),
  })

  const openNew = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const editTodo = (todo: TodoView) => {
    setDetailOpen(false)
    setEditing(todo)
    setEditorOpen(true)
  }

  const openPicker = (todo: TodoView) => {
    setPickerTask(todo)
    setPickerOpen(true)
  }

  const resetFilters = () => {
    setStatus(SCOPE_DEFAULT_STATUS)
    setQuery('')
  }

  const back = (
    <IconButton aria-label={t('todos.scope.back')} onClick={() => navigate('/todos')}>
      <ArrowLeft aria-hidden className="h-5 w-5" />
    </IconButton>
  )

  if (todos === undefined) {
    return (
      <>
        <PageHeader leading={back} title={<Skeleton className="h-9 w-48" />} />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      </>
    )
  }

  if (!parent) return null

  const hasFilters = status !== SCOPE_DEFAULT_STATUS || query !== ''

  return (
    <>
      <PageHeader
        eyebrow={t('todos.scope.eyebrow', { done: counts.done, total: counts.total })}
        title={parent.title}
        leading={back}
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={openNew}
            disabled={Math.max(counts.total, parent.children_total ?? 0) >= MAX_SUBTASKS}
          >
            <Plus aria-hidden className="h-4 w-4" />
            {t('todos.scope.newSubtask')}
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
        onStatus={setStatus}
        tags={[]}
        tag={null}
        onTag={() => undefined}
        hasUntagged={false}
        showTags={false}
        active={hasFilters}
        onReset={resetFilters}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={<ListTodo aria-hidden className="h-6 w-6" />}
          title={hasFilters ? t('todos.scope.noResultsTitle') : t('todos.scope.emptyTitle')}
          description={
            hasFilters
              ? t('todos.scope.noResultsDescription')
              : t('todos.scope.emptyDescription')
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={resetFilters}>
                {t('common.clear')}
              </Button>
            ) : (
              <Button onClick={openNew}>
                <Plus aria-hidden className="h-4 w-4" />
                {t('todos.scope.addSubtask')}
              </Button>
            )
          }
        />
      ) : (
        <section className="rounded-xl border border-border bg-card px-4">
          {visible.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              onToggle={() => actions.toggle(todo)}
              onOpen={() => {
                setDetailId(todo.id)
                setDetailOpen(true)
              }}
              actions={
                <TodoActionsMenu
                  items={actions.rowActions(todo, {
                    onEdit: editTodo,
                    onPickParent: openPicker,
                  })}
                />
              }
            />
          ))}
        </section>
      )}

      <TodoDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        todo={selected}
        onEdit={() => selected && editTodo(selected)}
        onToggle={() => selected && actions.toggle(selected)}
        onDelete={() => selected && actions.remove(selected)}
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
          if (task) actions.moveUnder(task, parentId)
        }}
      />
    </>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ListTodo, Plus } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FilterToolbar } from '../components/layout/FilterToolbar'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { Skeleton } from '../components/ui/skeleton'
import { SubtaskPickerSheet } from '../features/todos/SubtaskPickerSheet'
import { TodoActionsMenu } from '../features/todos/TodoActionsMenu'
import { TodoDetailSheet } from '../features/todos/TodoDetailSheet'
import { TodoEditorSheet } from '../features/todos/TodoEditorSheet'
import { TodoRow } from '../features/todos/TodoRow'
import { TODO_STATUSES, todoStatusOptions, type TodoStatus } from '../features/todos/todoFilters'
import { useTodoActions } from '../features/todos/useTodoActions'
import { useLocalTodos, useTodoHierarchySupported, type TodoView } from '../db/hooks'
import {
  computeTodoFilterCounts,
  defaultTagsForFilter,
  filterTodos,
  sortTodos,
} from '../domain/selectors'
import {
  isRoot,
  parentCandidates,
  progressFor,
  subtaskTagsForCreate,
} from '../domain/todoHierarchy'
import { usePersistedFilters } from '../lib/usePersistedFilters'

export function TodosPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const todos = useLocalTodos()
  const hierarchy = useTodoHierarchySupported()
  const [filters, setFilters] = usePersistedFilters<TodoStatus>(
    'kh.filters.todos.v1',
    TODO_STATUSES,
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
  const statuses = useMemo(() => todoStatusOptions(t, filterCounts), [filterCounts, t])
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
    return [...seen].sort((a, b) => a.localeCompare(b, i18n.language))
  }, [roots, i18n.language])
  const hasUntagged = useMemo(() => roots.some((todo) => todo.tags.length === 0), [roots])

  const actions = useTodoActions({
    todos,
    visible,
    hierarchy,
    onDeleted: () => setDetailOpen(false),
  })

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

  const openScope = (todo: TodoView) => navigate(`/todos/${todo.id}`)

  const openPicker = (todo: TodoView) => {
    setPickerTask(todo)
    setPickerOpen(true)
  }

  const resetFilters = () => {
    setFilters({ status: 'open', tag: null })
    setQuery('')
  }
  const hasFilters = status !== 'open' || tag !== null || query !== ''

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
            <Plus aria-hidden className="h-4 w-4" />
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
        active={hasFilters}
        onReset={resetFilters}
      />

      {todos === undefined ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ListTodo aria-hidden className="h-6 w-6" />}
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
            query || tag ? (
              <Button variant="outline" onClick={resetFilters}>
                {t('common.clear')}
              </Button>
            ) : (
              <Button onClick={openNew}>
                <Plus aria-hidden className="h-4 w-4" />
                {t('todos.newTask')}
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
              progress={hierarchy ? progressFor(todo, todos ?? []) : undefined}
              onToggle={() => actions.toggle(todo)}
              onOpen={() => {
                setDetailId(todo.id)
                setDetailOpen(true)
              }}
              onOpenSubtasks={hierarchy ? () => openScope(todo) : undefined}
              actions={
                <TodoActionsMenu
                  items={actions.rowActions(todo, {
                    onEdit: editTodo,
                    onPickParent: openPicker,
                    onAddSubtask: openSubtask,
                    onOpenSubtasks: openScope,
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
        progress={selectedProgress}
        onOpenSubtasks={
          selected && selectedProgress && selectedProgress.total > 0
            ? () => {
                setDetailOpen(false)
                openScope(selected)
              }
            : undefined
        }
        onEdit={() => selected && editTodo(selected)}
        onToggle={() => selected && actions.toggle(selected)}
        onDelete={() => selected && actions.remove(selected)}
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
          if (task) actions.moveUnder(task, parentId)
        }}
      />
    </>
  )
}

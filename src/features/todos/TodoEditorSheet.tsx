import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Tag, Trash2 } from 'lucide-react'
import {
  TodoChildLimitError,
  TodoHasChildrenError,
  createTodoLocal,
  deleteTodoLocal,
  restoreTodoLocal,
  updateTodoLocal,
} from '../../db/todos'
import type { TodoView } from '../../db/hooks'
import { MAX_TAGS, parseTagInput, tagInputOverflows, toggleTag } from '../../domain/tags'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'
import { Textarea } from '../../components/ui/textarea'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../../components/ui/sheet'
import { useDiscardGuard } from '../shared/useDiscardGuard'

interface TodoForm {
  text: string
  tags: string
  details: string
  dueDate: string
}

const EMPTY_FORM: TodoForm = { text: '', tags: '', details: '', dueDate: '' }

export function TodoEditorSheet({
  open,
  onOpenChange,
  todo,
  parent,
  initialTag,
  initialTags,
  childrenTotal = 0,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  todo?: TodoView | null
  parent?: TodoView | null
  initialTag?: string | null
  initialTags?: string[]
  childrenTotal?: number
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState<TodoForm>(EMPTY_FORM)
  const [initial, setInitial] = useState<TodoForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const initialTagsKey = useMemo(() => (initialTags ?? []).join(', '), [initialTags])
  const seededTag =
    !todo && initialTag && parseTagInput(form.tags).includes(initialTag) ? initialTag : null
  const dirty = open && JSON.stringify(form) !== JSON.stringify(initial)
  const { requestOpenChange, discardDialog } = useDiscardGuard(dirty, onOpenChange)

  useEffect(() => {
    if (!open) return
    const next: TodoForm = {
      text: todo?.title ?? '',
      tags: todo ? todo.tags.join(', ') : initialTagsKey,
      details: todo?.details ?? '',
      dueDate: todo?.due_date ?? '',
    }
    setForm(next)
    setInitial(next)
  }, [open, todo, initialTagsKey])

  const set = (field: keyof TodoForm) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }))

  const errorMessage = (error: unknown) => {
    if (error instanceof TodoHasChildrenError) return t('todos.toasts.hasChildren')
    if (error instanceof TodoChildLimitError) return t('todos.toasts.childLimit')
    return error instanceof Error ? error.message : t('todos.toasts.saveFailed')
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.text.trim()) return
    setSaving(true)
    try {
      const input = {
        text: form.text.trim(),
        tags: parseTagInput(form.tags),
        details: form.details.trim(),
        due_date: form.dueDate || null,
      }
      if (todo) {
        await updateTodoLocal(todo.id, input)
      } else {
        await createTodoLocal({ ...input, parent_id: parent?.id ?? null })
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!todo) return
    if (Math.max(todo.children_total ?? 0, childrenTotal) > 0) {
      toast.error(t('todos.toasts.hasChildren'))
      return
    }
    const snapshot = todo
    try {
      await deleteTodoLocal(todo.id)
    } catch (error) {
      toast.error(errorMessage(error))
      return
    }
    onOpenChange(false)
    toast(t('todos.toasts.deleted'), {
      action: {
        label: t('common.undo'),
        onClick: () => {
          void restoreTodoLocal(snapshot).catch((error: unknown) => {
            toast.error(errorMessage(error))
          })
        },
      },
    })
  }

  return (
    <>
      <Sheet open={open} onOpenChange={requestOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {todo
                ? t('todos.editor.editTitle')
                : parent
                  ? t('todos.editor.newSubtaskTitle')
                  : t('todos.editor.newTitle')}
            </SheetTitle>
            <SheetDescription>
              {parent
                ? t('todos.editor.subtaskDescription', { title: parent.title })
                : t('todos.editor.description')}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="todo-text">{t('todos.editor.textLabel')}</Label>
              <Input
                id="todo-text"
                autoFocus
                value={form.text}
                onChange={(event) => set('text')(event.target.value)}
                placeholder={t('todos.editor.titlePlaceholder')}
                maxLength={300}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="todo-tags">{t('todos.editor.tagsLabel')}</Label>
              <Input
                id="todo-tags"
                value={form.tags}
                onChange={(event) => set('tags')(event.target.value)}
                placeholder={t('todos.editor.tagsPlaceholder')}
                autoCapitalize="none"
                aria-describedby={tagInputOverflows(form.tags) ? 'todo-tags-limit' : undefined}
              />
              {tagInputOverflows(form.tags) && (
                <p id="todo-tags-limit" className="text-xs text-muted-foreground">
                  {t('todos.editor.tagsLimit', { max: MAX_TAGS })}
                </p>
              )}
              {seededTag && (
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Tag aria-hidden className="h-3 w-3 shrink-0" />
                  <span>{t('common.fromFilterTag', { tag: seededTag })}</span>
                  <button
                    type="button"
                    onClick={() =>
                      set('tags')(toggleTag(parseTagInput(form.tags), seededTag).join(', '))
                    }
                    className="touch-target font-semibold text-foreground/80 underline-offset-2 hover:underline"
                  >
                    {t('common.remove')}
                  </button>
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="todo-due">{t('todos.editor.dueLabel')}</Label>
              <Input
                id="todo-due"
                type="date"
                value={form.dueDate}
                onChange={(event) => set('dueDate')(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="todo-details">{t('todos.editor.detailsLabel')}</Label>
              <Textarea
                id="todo-details"
                value={form.details}
                onChange={(event) => set('details')(event.target.value)}
                placeholder={t('todos.editor.detailsPlaceholder')}
                rows={3}
              />
            </div>

            <SheetFooter>
              {todo && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive sm:mr-auto"
                  onClick={() => void remove()}
                >
                  <Trash2 aria-hidden className="h-4 w-4" />
                  {t('common.delete')}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => requestOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saving || !form.text.trim()}>
                {t('common.save')}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
      {discardDialog}
    </>
  )
}

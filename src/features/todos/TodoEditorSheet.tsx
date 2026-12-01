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
import { normalizeTags, toggleTag } from '../../domain/tags'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'
import { Textarea } from '../../components/ui/textarea'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../../components/ui/sheet'

const MAX_TAGS = 10

function parseTagInput(input: string): string[] {
  return normalizeTags(
    input
      .split(/[,\s]+/)
      .map((tag) => tag.replace(/^#/, '').trim())
      .filter(Boolean),
  ).slice(0, MAX_TAGS)
}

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
  const [text, setText] = useState('')
  const [tags, setTags] = useState('')
  const [details, setDetails] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [saving, setSaving] = useState(false)
  const initialTagsKey = useMemo(() => (initialTags ?? []).join(', '), [initialTags])
  const seededTag =
    !todo && initialTag && parseTagInput(tags).includes(initialTag) ? initialTag : null

  useEffect(() => {
    if (!open) return
    setText(todo?.title ?? '')
    setTags(todo ? todo.tags.join(', ') : initialTagsKey)
    setDetails(todo?.details ?? '')
    setDueDate(todo?.due_date ?? '')
  }, [open, todo, initialTagsKey])

  const errorMessage = (error: unknown) => {
    if (error instanceof TodoHasChildrenError) return t('todos.toasts.hasChildren')
    if (error instanceof TodoChildLimitError) return t('todos.toasts.childLimit')
    return error instanceof Error ? error.message : t('todos.toasts.saveFailed')
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    setSaving(true)
    try {
      const input = {
        text: text.trim(),
        tags: parseTagInput(tags),
        details: details.trim(),
        due_date: dueDate || null,
      }
      if (todo) {
        await updateTodoLocal(todo.id, input)
        toast.success(t('todos.toasts.updated'))
      } else {
        await createTodoLocal({ ...input, parent_id: parent?.id ?? null })
        toast.success(t('todos.toasts.saved'))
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
    <Sheet open={open} onOpenChange={onOpenChange}>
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
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={t('todos.editor.titlePlaceholder')}
              maxLength={300}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="todo-tags">{t('todos.editor.tagsLabel')}</Label>
            <Input
              id="todo-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder={t('todos.editor.tagsPlaceholder')}
              autoCapitalize="none"
            />
            {seededTag && (
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Tag className="h-3 w-3 shrink-0" />
                <span>{t('common.fromFilterTag', { tag: seededTag })}</span>
                <button
                  type="button"
                  onClick={() => setTags(toggleTag(parseTagInput(tags), seededTag).join(', '))}
                  className="font-semibold text-foreground/80 underline-offset-2 hover:underline"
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
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="todo-details">{t('todos.editor.detailsLabel')}</Label>
            <Textarea
              id="todo-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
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
                <Trash2 className="h-4 w-4" />
                {t('common.delete')}
              </Button>
            )}
            <SheetClose asChild>
              <Button type="button" variant="outline">
                {t('common.cancel')}
              </Button>
            </SheetClose>
            <Button type="submit" disabled={saving || !text.trim()}>
              {t('common.save')}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

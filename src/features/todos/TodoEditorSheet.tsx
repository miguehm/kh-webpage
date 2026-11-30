import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Tag, Trash2 } from 'lucide-react'
import { createTodoLocal, deleteTodoLocal, updateTodoLocal } from '../../db/todos'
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

function parseTagInput(input: string): string[] {
  return normalizeTags(
    input
      .split(/[,\s]+/)
      .map((tag) => tag.replace(/^#/, '').trim())
      .filter(Boolean),
  )
}

export function TodoEditorSheet({
  open,
  onOpenChange,
  todo,
  initialTag,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  todo?: TodoView | null
  initialTag?: string | null
}) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [tags, setTags] = useState('')
  const [details, setDetails] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [saving, setSaving] = useState(false)
  const seededTag =
    !todo && initialTag && parseTagInput(tags).includes(initialTag) ? initialTag : null

  useEffect(() => {
    if (!open) return
    setText(todo?.title ?? '')
    setTags(todo ? todo.tags.join(', ') : (initialTag ?? ''))
    setDetails(todo?.details ?? '')
    setDueDate(todo?.due_date ?? '')
  }, [open, todo, initialTag])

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
        await createTodoLocal(input)
        toast.success(t('todos.toasts.saved'))
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('todos.toasts.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!todo) return
    const snapshot = todo
    await deleteTodoLocal(todo.id)
    onOpenChange(false)
    toast(t('todos.toasts.deleted'), {
      action: {
        label: t('common.undo'),
        onClick: () => {
          void createTodoLocal({
            id: snapshot.id,
            text: snapshot.title,
            tags: snapshot.tags,
            details: snapshot.details,
            due_date: snapshot.due_date,
            done: snapshot.done,
          })
        },
      },
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{todo ? t('todos.editor.editTitle') : t('todos.editor.newTitle')}</SheetTitle>
          <SheetDescription>{t('todos.editor.description')}</SheetDescription>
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

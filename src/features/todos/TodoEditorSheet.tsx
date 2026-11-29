import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Trash2 } from 'lucide-react'
import { createTodoLocal, deleteTodoLocal, updateTodoLocal } from '../../db/todos'
import type { TodoView } from '../../db/hooks'
import { normalizeTags } from '../../domain/tags'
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
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  todo?: TodoView | null
}) {
  const [text, setText] = useState('')
  const [tags, setTags] = useState('')
  const [details, setDetails] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setText(todo?.title ?? '')
    setTags(todo?.tags.join(', ') ?? '')
    setDetails(todo?.details ?? '')
    setDueDate(todo?.due_date ?? '')
  }, [open, todo])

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
        toast.success('Tarea actualizada')
      } else {
        await createTodoLocal(input)
        toast.success('Tarea guardada')
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!todo) return
    const snapshot = todo
    await deleteTodoLocal(todo.id)
    onOpenChange(false)
    toast('Tarea borrada', {
      action: {
        label: 'Deshacer',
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
          <SheetTitle>{todo ? 'Editar tarea' : 'Nueva tarea'}</SheetTitle>
          <SheetDescription>
            Usa #tags para agrupar. La fecha límite es opcional.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="todo-text">Qué hay que hacer</Label>
            <Input
              id="todo-text"
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Comprar leche #casa"
              maxLength={300}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="todo-tags">Tags</Label>
            <Input
              id="todo-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="casa, urgente"
              autoCapitalize="none"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="todo-due">Fecha límite</Label>
            <Input
              id="todo-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="todo-details">Nota</Label>
            <Textarea
              id="todo-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Detalles opcionales"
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
                Borrar
              </Button>
            )}
            <SheetClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </SheetClose>
            <Button type="submit" disabled={saving || !text.trim()}>
              Guardar
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

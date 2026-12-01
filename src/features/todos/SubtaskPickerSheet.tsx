import { ListTree } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Todo } from '../../domain/types'
import { progressFor } from '../../domain/todoHierarchy'
import { Badge } from '../../components/ui/badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../../components/ui/sheet'

export function SubtaskPickerSheet({
  open,
  onOpenChange,
  title,
  candidates,
  todos,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  candidates: Todo[]
  todos: Todo[]
  onPick: (parentId: string) => void
}) {
  const { t } = useTranslation()
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{t('todos.picker.description')}</SheetDescription>
        </SheetHeader>
        {candidates.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            {t('todos.picker.empty')}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {candidates.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                onClick={() => onPick(candidate.id)}
                className="flex w-full items-center gap-3 border-b border-border/70 px-4 py-3 text-left last:border-b-0 hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {candidate.title}
                </span>
                <Badge variant="outline">
                  <ListTree className="mr-1 h-3 w-3" />
                  {progressFor(candidate, todos).total}
                </Badge>
              </button>
            ))}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

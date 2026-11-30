import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Tag, Trash2 } from 'lucide-react'
import {
  createShoppingLocal,
  deleteShoppingLocal,
  updateShoppingLocal,
} from '../../db/shopping'
import type { ShoppingView } from '../../db/hooks'
import { normalizeTags, toggleTag } from '../../domain/tags'
import { minorToInput, parseMXNToMinor, parseQuantityInput } from '../../domain/money'
import { useFormatters } from '../../i18n/useFormatters'
import { Button } from '../../components/ui/button'
import { Checkbox } from '../../components/ui/checkbox'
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

const UNITS = ['kg', 'g', 'l', 'ml', 'pcs', 'pack', 'box', 'bottle', 'bag', 'can']

function parseTagInput(input: string): string[] {
  return normalizeTags(
    input
      .split(/[,\s]+/)
      .map((tag) => tag.replace(/^#/, '').trim())
      .filter(Boolean),
  )
}

export function ShoppingEditorSheet({
  open,
  onOpenChange,
  item,
  initialText,
  initialTag,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: ShoppingView | null
  initialText?: string
  initialTag?: string | null
  onSaved?: () => void
}) {
  const { t } = useTranslation()
  const { formatMXN } = useFormatters()
  const [text, setText] = useState('')
  const [tags, setTags] = useState('')
  const [details, setDetails] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState('')
  const [price, setPrice] = useState('')
  const [purchased, setPurchased] = useState(false)
  const [saving, setSaving] = useState(false)
  const seededTag =
    !item && initialTag && parseTagInput(tags).includes(initialTag) ? initialTag : null

  useEffect(() => {
    if (!open) return
    setText(item ? item.title : (initialText ?? ''))
    setTags(item ? item.tags.join(', ') : (initialTag ?? ''))
    setDetails(item?.details ?? '')
    setDueDate(item?.due_date ?? '')
    setQuantity(item ? String(item.quantity) : '1')
    setUnit(item?.unit ?? '')
    setPrice(item?.price_minor != null ? minorToInput(item.price_minor) : '')
    setPurchased(item?.purchased ?? false)
  }, [open, item, initialText, initialTag])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    const parsedQuantity = parseQuantityInput(quantity)
    if (parsedQuantity == null) {
      toast.error(t('errors.quantityRange'))
      return
    }
    const parsedPrice = price.trim() ? parseMXNToMinor(price) : null
    if (price.trim() && parsedPrice == null) {
      toast.error(t('errors.priceInvalid'))
      return
    }

    setSaving(true)
    try {
      const input = {
        text: text.trim(),
        tags: parseTagInput(tags),
        details: details.trim(),
        due_date: dueDate || null,
        quantity: parsedQuantity,
        unit: unit.trim() ? unit.trim().toLowerCase() : null,
        price_minor: parsedPrice,
        purchased,
      }
      if (item) {
        await updateShoppingLocal(item.id, input)
        toast.success(t('shopping.toasts.updated'))
      } else {
        await createShoppingLocal(input)
        onSaved?.()
        toast.success(t('shopping.toasts.added'))
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('shopping.toasts.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!item) return
    const snapshot = item
    await deleteShoppingLocal(item.id)
    onOpenChange(false)
    toast(t('shopping.toasts.deleted'), {
      action: {
        label: t('common.undo'),
        onClick: () => {
          void createShoppingLocal({
            id: snapshot.id,
            text: snapshot.title,
            tags: snapshot.tags,
            details: snapshot.details,
            due_date: snapshot.due_date,
            quantity: snapshot.quantity,
            unit: snapshot.unit,
            price_minor: snapshot.price_minor,
            purchased: snapshot.purchased,
          })
        },
      },
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{item ? t('shopping.editor.editTitle') : t('shopping.editor.newTitle')}</SheetTitle>
          <SheetDescription>{t('shopping.editor.description')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="shop-text">{t('shopping.editor.textLabel')}</Label>
            <Input
              id="shop-text"
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={t('shopping.editor.titlePlaceholder')}
              maxLength={300}
            />
          </div>

          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <div className="space-y-2">
              <Label htmlFor="shop-qty">{t('shopping.editor.quantityLabel')}</Label>
              <Input
                id="shop-qty"
                inputMode="decimal"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shop-unit">{t('shopping.editor.unitLabel')}</Label>
              <Input
                id="shop-unit"
                list="shopping-units"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                placeholder={t('shopping.editor.unitPlaceholder')}
                autoCapitalize="none"
              />
              <datalist id="shopping-units">
                {UNITS.map((value) => (
                  <option key={value} value={value} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop-price">{t('shopping.editor.priceLabel')}</Label>
            <Input
              id="shop-price"
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="0.00"
            />
            <p className="text-[11px] text-muted-foreground">
              {price.trim() && parseMXNToMinor(price) != null
                ? t('shopping.editor.pricePreview', { amount: formatMXN(parseMXNToMinor(price)) })
                : t('shopping.editor.priceHint')}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop-tags">{t('shopping.editor.tagsLabel')}</Label>
            <Input
              id="shop-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder={t('shopping.editor.tagsPlaceholder')}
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
            <Label htmlFor="shop-due">{t('shopping.editor.dueLabel')}</Label>
            <Input
              id="shop-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop-details">{t('shopping.editor.detailsLabel')}</Label>
            <Textarea
              id="shop-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder={t('shopping.editor.detailsPlaceholder')}
              rows={3}
            />
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5">
            <Checkbox
              id="shop-purchased"
              checked={purchased}
              onCheckedChange={(checked) => setPurchased(checked === true)}
            />
            <Label htmlFor="shop-purchased" className="normal-case tracking-normal">
              {t('shopping.editor.purchasedLabel')}
            </Label>
          </div>

          <SheetFooter>
            {item && (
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

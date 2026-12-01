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
import { MAX_TAGS, parseTagInput, tagInputOverflows, toggleTag } from '../../domain/tags'
import { minorToInput, parseMXNToMinor, parseQuantityInput } from '../../domain/money'
import { useFormatters } from '../../i18n/useFormatters'
import { Button } from '../../components/ui/button'
import { Checkbox } from '../../components/ui/checkbox'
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

const UNITS = ['kg', 'g', 'l', 'ml', 'pcs', 'pack', 'box', 'bottle', 'bag', 'can'] as const

interface ShoppingForm {
  text: string
  tags: string
  details: string
  dueDate: string
  quantity: string
  unit: string
  price: string
  purchased: boolean
}

const EMPTY_FORM: ShoppingForm = {
  text: '',
  tags: '',
  details: '',
  dueDate: '',
  quantity: '1',
  unit: '',
  price: '',
  purchased: false,
}

type FieldErrors = Partial<Record<'quantity' | 'price', string>>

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
  const [form, setForm] = useState<ShoppingForm>(EMPTY_FORM)
  const [initial, setInitial] = useState<ShoppingForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const seededTag =
    !item && initialTag && parseTagInput(form.tags).includes(initialTag) ? initialTag : null
  const dirty = open && JSON.stringify(form) !== JSON.stringify(initial)
  const { requestOpenChange, discardDialog } = useDiscardGuard(dirty, onOpenChange)
  const pricePreview = form.price.trim() ? parseMXNToMinor(form.price) : null

  useEffect(() => {
    if (!open) return
    const next: ShoppingForm = {
      text: item ? item.title : (initialText ?? ''),
      tags: item ? item.tags.join(', ') : (initialTag ?? ''),
      details: item?.details ?? '',
      dueDate: item?.due_date ?? '',
      quantity: item ? String(item.quantity) : '1',
      unit: item?.unit ?? '',
      price: item?.price_minor != null ? minorToInput(item.price_minor) : '',
      purchased: item?.purchased ?? false,
    }
    setForm(next)
    setInitial(next)
    setErrors({})
  }, [open, item, initialText, initialTag])

  const set =
    <K extends keyof ShoppingForm>(field: K) =>
    (value: ShoppingForm[K]) => {
      setForm((current) => ({ ...current, [field]: value }))
      if (field === 'quantity' || field === 'price') {
        setErrors((current) => ({ ...current, [field]: undefined }))
      }
    }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.text.trim()) return
    const parsedQuantity = parseQuantityInput(form.quantity)
    const parsedPrice = form.price.trim() ? parseMXNToMinor(form.price) : null
    const nextErrors: FieldErrors = {
      quantity: parsedQuantity == null ? t('errors.quantityRange') : undefined,
      price: form.price.trim() && parsedPrice == null ? t('errors.priceInvalid') : undefined,
    }
    if (nextErrors.quantity || nextErrors.price) {
      setErrors(nextErrors)
      document.getElementById(nextErrors.quantity ? 'shop-qty' : 'shop-price')?.focus()
      return
    }

    setSaving(true)
    try {
      const input = {
        text: form.text.trim(),
        tags: parseTagInput(form.tags),
        details: form.details.trim(),
        due_date: form.dueDate || null,
        quantity: parsedQuantity as number,
        unit: form.unit.trim() ? form.unit.trim().toLowerCase() : null,
        price_minor: parsedPrice,
        purchased: form.purchased,
      }
      if (item) {
        await updateShoppingLocal(item.id, input)
      } else {
        await createShoppingLocal(input)
        onSaved?.()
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
    <>
      <Sheet open={open} onOpenChange={requestOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {item ? t('shopping.editor.editTitle') : t('shopping.editor.newTitle')}
            </SheetTitle>
            <SheetDescription>{t('shopping.editor.description')}</SheetDescription>
          </SheetHeader>

          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="shop-text">{t('shopping.editor.textLabel')}</Label>
              <Input
                id="shop-text"
                autoFocus
                value={form.text}
                onChange={(event) => set('text')(event.target.value)}
                placeholder={t('shopping.editor.titlePlaceholder')}
                maxLength={300}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="shop-qty">{t('shopping.editor.quantityLabel')}</Label>
                <Input
                  id="shop-qty"
                  inputMode="decimal"
                  value={form.quantity}
                  onChange={(event) => set('quantity')(event.target.value)}
                  placeholder="1"
                  aria-invalid={errors.quantity ? true : undefined}
                  aria-describedby={errors.quantity ? 'shop-qty-error' : undefined}
                  className={errors.quantity ? 'border-destructive' : undefined}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shop-unit">{t('shopping.editor.unitLabel')}</Label>
                <Input
                  id="shop-unit"
                  list="shopping-units"
                  value={form.unit}
                  onChange={(event) => set('unit')(event.target.value)}
                  placeholder={t('shopping.editor.unitPlaceholder')}
                  autoCapitalize="none"
                />
                <datalist id="shopping-units">
                  {UNITS.map((value) => (
                    <option key={value} value={value} label={t(`shopping.units.${value}`)} />
                  ))}
                </datalist>
              </div>
              {errors.quantity && (
                <p id="shop-qty-error" className="col-span-2 -mt-1 text-xs font-medium text-destructive">
                  {errors.quantity}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="shop-price">{t('shopping.editor.priceLabel')}</Label>
              <Input
                id="shop-price"
                inputMode="decimal"
                value={form.price}
                onChange={(event) => set('price')(event.target.value)}
                placeholder="0.00"
                aria-invalid={errors.price ? true : undefined}
                aria-describedby="shop-price-hint"
                className={errors.price ? 'border-destructive' : undefined}
              />
              <p
                id="shop-price-hint"
                className={
                  errors.price
                    ? 'text-xs font-medium text-destructive'
                    : 'text-xs text-muted-foreground'
                }
              >
                {errors.price ??
                  (pricePreview != null
                    ? t('shopping.editor.pricePreview', { amount: formatMXN(pricePreview) })
                    : t('shopping.editor.priceHint'))}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="shop-tags">{t('shopping.editor.tagsLabel')}</Label>
              <Input
                id="shop-tags"
                value={form.tags}
                onChange={(event) => set('tags')(event.target.value)}
                placeholder={t('shopping.editor.tagsPlaceholder')}
                autoCapitalize="none"
                aria-describedby={tagInputOverflows(form.tags) ? 'shop-tags-limit' : undefined}
              />
              {tagInputOverflows(form.tags) && (
                <p id="shop-tags-limit" className="text-xs text-muted-foreground">
                  {t('shopping.editor.tagsLimit', { max: MAX_TAGS })}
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
              <Label htmlFor="shop-due">{t('shopping.editor.dueLabel')}</Label>
              <Input
                id="shop-due"
                type="date"
                value={form.dueDate}
                onChange={(event) => set('dueDate')(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="shop-details">{t('shopping.editor.detailsLabel')}</Label>
              <Textarea
                id="shop-details"
                value={form.details}
                onChange={(event) => set('details')(event.target.value)}
                placeholder={t('shopping.editor.detailsPlaceholder')}
                rows={3}
              />
            </div>

            <div className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5">
              <Checkbox
                id="shop-purchased"
                checked={form.purchased}
                onCheckedChange={(checked) => set('purchased')(checked === true)}
              />
              <label htmlFor="shop-purchased" className="text-sm font-medium">
                {t('shopping.editor.purchasedLabel')}
              </label>
            </div>

            <SheetFooter>
              {item && (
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

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Trash2 } from 'lucide-react'
import {
  createShoppingLocal,
  deleteShoppingLocal,
  updateShoppingLocal,
} from '../../db/shopping'
import type { ShoppingView } from '../../db/hooks'
import { normalizeTags } from '../../domain/tags'
import { formatMXN, minorToInput, parseMXNToMinor, parseQuantityInput } from '../../domain/money'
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
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: ShoppingView | null
  initialText?: string
  onSaved?: () => void
}) {
  const [text, setText] = useState('')
  const [tags, setTags] = useState('')
  const [details, setDetails] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState('')
  const [price, setPrice] = useState('')
  const [purchased, setPurchased] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setText(item ? item.title : (initialText ?? ''))
    setTags(item?.tags.join(', ') ?? '')
    setDetails(item?.details ?? '')
    setDueDate(item?.due_date ?? '')
    setQuantity(item ? String(item.quantity) : '1')
    setUnit(item?.unit ?? '')
    setPrice(item?.price_minor != null ? minorToInput(item.price_minor) : '')
    setPurchased(item?.purchased ?? false)
  }, [open, item, initialText])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    const parsedQuantity = parseQuantityInput(quantity)
    if (parsedQuantity == null) {
      toast.error('La cantidad debe estar entre 0.001 y 9999')
      return
    }
    const parsedPrice = price.trim() ? parseMXNToMinor(price) : null
    if (price.trim() && parsedPrice == null) {
      toast.error('El precio no es válido')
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
        toast.success('Ítem actualizado')
      } else {
        await createShoppingLocal(input)
        onSaved?.()
        toast.success('Añadido a la lista')
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!item) return
    const snapshot = item
    await deleteShoppingLocal(item.id)
    onOpenChange(false)
    toast('Ítem borrado', {
      action: {
        label: 'Deshacer',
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
          <SheetTitle>{item ? 'Editar compra' : 'Nueva compra'}</SheetTitle>
          <SheetDescription>
            El importe es el total de la línea, en pesos. La unidad es opcional.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="shop-text">Qué comprar</Label>
            <Input
              id="shop-text"
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Leche entera #lacteos"
              maxLength={300}
            />
          </div>

          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <div className="space-y-2">
              <Label htmlFor="shop-qty">Cantidad</Label>
              <Input
                id="shop-qty"
                inputMode="decimal"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shop-unit">Unidad</Label>
              <Input
                id="shop-unit"
                list="shopping-units"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                placeholder="kg, l, pcs"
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
            <Label htmlFor="shop-price">Importe total (MXN)</Label>
            <Input
              id="shop-price"
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="0.00"
            />
            <p className="text-[11px] text-muted-foreground">
              {price.trim() && parseMXNToMinor(price) != null
                ? `Se guardará como ${formatMXN(parseMXNToMinor(price))}`
                : 'Déjalo vacío si no conoces el precio.'}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop-tags">Tags / pasillo</Label>
            <Input
              id="shop-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="frescos, limpieza"
              autoCapitalize="none"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop-due">Fecha límite</Label>
            <Input
              id="shop-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop-details">Nota</Label>
            <Textarea
              id="shop-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Marca, tamaño, alternativa…"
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
              Ya está comprado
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

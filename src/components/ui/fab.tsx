import { Plus } from 'lucide-react'
import { useKeyboardOpen } from '../../lib/useKeyboardOpen'
import { cn } from '../../lib/cn'

/**
 * Floating add button for list screens (DESIGN.md › Fab). Aligned to the
 * 560 px column, above the bottom nav. Hidden and inert while a sheet is open
 * (`hidden`) or the on-screen keyboard is up.
 */
export function Fab({
  'aria-label': label,
  onClick,
  disabled = false,
  hidden = false,
}: {
  'aria-label': string
  onClick: () => void
  disabled?: boolean
  hidden?: boolean
}) {
  const keyboardOpen = useKeyboardOpen()
  const concealed = hidden || keyboardOpen

  return (
    <div
      className="fab-offset pointer-events-none fixed inset-x-0 z-40 mx-auto flex w-full max-w-xl justify-end px-4"
      inert={concealed}
      data-state={concealed ? 'hidden' : 'visible'}
    >
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'pointer-events-auto grid h-14 w-14 place-items-center rounded-xl bg-primary text-primary-foreground shadow-soft transition-[opacity,transform,background-color] duration-150 ease-out hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 motion-safe:active:scale-[0.96]',
          concealed && 'pointer-events-none translate-y-4 opacity-0',
        )}
      >
        <Plus aria-hidden className="h-6 w-6" strokeWidth={2.25} />
      </button>
    </div>
  )
}

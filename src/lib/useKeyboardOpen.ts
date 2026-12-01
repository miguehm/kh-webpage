import { useEffect, useState } from 'react'

const KEYBOARD_THRESHOLD_PX = 120

function isEditable(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false
  if (element.isContentEditable) return true
  if (element.tagName === 'TEXTAREA') return true
  if (element.tagName !== 'INPUT') return false
  const type = (element as HTMLInputElement).type
  return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type)
}

/**
 * True while the on-screen keyboard is (likely) visible: an editable field has
 * focus on a touch device, or the visual viewport shrank noticeably.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const viewport = window.visualViewport
    const coarse = window.matchMedia?.('(pointer: coarse)')
    const check = () => {
      const editing = Boolean(coarse?.matches) && isEditable(document.activeElement)
      const shrunk = viewport
        ? window.innerHeight - viewport.height > KEYBOARD_THRESHOLD_PX
        : false
      setOpen(editing || shrunk)
    }
    // focusout fires before the next element gets focus: re-check afterwards.
    const deferredCheck = () => window.setTimeout(check, 0)
    document.addEventListener('focusin', check)
    document.addEventListener('focusout', deferredCheck)
    viewport?.addEventListener('resize', check)
    check()
    return () => {
      document.removeEventListener('focusin', check)
      document.removeEventListener('focusout', deferredCheck)
      viewport?.removeEventListener('resize', check)
    }
  }, [])

  return open
}

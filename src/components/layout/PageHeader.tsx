import type { ReactNode } from 'react'
import { Logo } from '../brand/Logo'
import { ThemeMenu } from './ThemeMenu'

/**
 * Compact header: mark (or a leading control) + eyebrow and actions on one
 * line, serif title below. It scrolls away; the filter bar is what sticks.
 */
export function PageHeader({
  eyebrow,
  title,
  actions,
  leading,
}: {
  eyebrow?: string
  title: ReactNode
  actions?: ReactNode
  leading?: ReactNode
}) {
  return (
    <header className="pb-4 pt-2">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {leading ?? <Logo />}
          {eyebrow && <span className="text-overline truncate">{eyebrow}</span>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          <ThemeMenu />
        </div>
      </div>
      <h1 className="mt-1 break-words font-display text-4xl leading-[1.05] tracking-tight">
        {title}
      </h1>
    </header>
  )
}

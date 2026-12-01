import type { ReactNode } from 'react'
import { Logo } from '../brand/Logo'
import { ThemeMenu } from './ThemeMenu'

export function PageHeader({
  eyebrow,
  title,
  actions,
  leading,
}: {
  eyebrow?: string
  title: string
  actions?: ReactNode
  leading?: ReactNode
}) {
  return (
    <header className="flex items-start justify-between gap-3 pb-5 pt-3">
      {leading}
      <div className="min-w-0">
        <div className="mb-3 flex items-center gap-2">
          <Logo />
          {eyebrow && (
            <span className="shrink-0 whitespace-nowrap rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {eyebrow}
            </span>
          )}
        </div>
        <h1 className="break-words font-display text-[2.6rem] leading-[0.95] tracking-tight">
          {title}
        </h1>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 pt-1">
        {actions}
        <ThemeMenu />
      </div>
    </header>
  )
}

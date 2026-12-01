import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'

export function DetailSection({
  title,
  children,
  className,
}: {
  title?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('border-t border-border/70 py-4 first:border-t-0 first:pt-0', className)}>
      {title && <h3 className="text-overline mb-2">{title}</h3>}
      {children}
    </section>
  )
}

export function DetailField({
  label,
  children,
  tabular,
}: {
  label: string
  children: ReactNode
  tabular?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className={cn('min-w-0 text-right text-sm font-medium', tabular && 'tabular')}>
        {children}
      </dd>
    </div>
  )
}

/** Collapsed block for technical metadata (revision, timestamps, currency). */
export function DetailAdvanced({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <details className="group border-t border-border/70 py-2">
      <summary className="text-overline flex min-h-11 cursor-pointer list-none items-center justify-between rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        {t('common.advanced')}
        <ChevronDown
          aria-hidden
          className="h-4 w-4 transition-transform motion-safe:duration-150 group-open:rotate-180"
        />
      </summary>
      <dl className="pb-2">{children}</dl>
    </details>
  )
}

export function DetailTags({ tags }: { tags: string[] }) {
  const { t } = useTranslation()
  if (tags.length === 0) {
    return <span className="text-sm text-muted-foreground">{t('common.untagged')}</span>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-xs font-medium text-foreground/80"
        >
          #{tag}
        </span>
      ))}
    </div>
  )
}

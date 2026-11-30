import type { ReactNode } from 'react'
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
      {title && (
        <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {title}
        </h3>
      )}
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
          className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium text-foreground/80"
        >
          #{tag}
        </span>
      ))}
    </div>
  )
}

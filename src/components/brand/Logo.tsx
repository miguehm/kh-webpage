import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <Link
      to="/shopping"
      className="inline-flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={t('nav.shopping')}
    >
      <img
        src="/icons/icon.svg"
        alt=""
        className="h-9 w-9 rounded-[10px] shadow-sm"
      />
      {!compact && (
        <span className="font-display text-2xl leading-none tracking-tight">
          Kh
        </span>
      )}
    </Link>
  )
}

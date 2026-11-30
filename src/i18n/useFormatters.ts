import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTime, formatDueDate, formatRelative } from '../domain/dates'
import { formatMXN, formatQuantity } from '../domain/money'

export function useLocale(): string {
  const { i18n } = useTranslation()
  return i18n.language === 'es' ? 'es-MX' : 'en-US'
}

export function useFormatters() {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'es' ? 'es-MX' : 'en-US'

  return useMemo(
    () => ({
      locale,
      formatMXN: (minor: number | null | undefined) => formatMXN(minor, locale),
      formatQuantity: (quantity: number | null | undefined) =>
        formatQuantity(quantity, locale),
      formatDateTime: (iso: string | null | undefined) => formatDateTime(iso, locale),
      formatDueDate: (due: string | null | undefined) =>
        formatDueDate(due, locale, {
          today: t('common.today'),
          tomorrow: t('common.tomorrow'),
          yesterday: t('common.yesterday'),
        }),
      formatRelative: (iso: string | null | undefined) =>
        iso ? formatRelative(iso, locale) : t('common.never'),
    }),
    [locale, t],
  )
}

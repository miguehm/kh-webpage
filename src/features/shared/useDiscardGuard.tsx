import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmSheet } from '../../components/ui/confirm-sheet'

/**
 * Wraps a sheet's `onOpenChange` so closing it with unsaved changes asks
 * first. Render `discardDialog` next to the sheet.
 */
export function useDiscardGuard(dirty: boolean, onOpenChange: (open: boolean) => void) {
  const { t } = useTranslation()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const requestOpenChange = (next: boolean) => {
    if (!next && dirty) {
      setConfirmOpen(true)
      return
    }
    onOpenChange(next)
  }

  const discardDialog = (
    <ConfirmSheet
      open={confirmOpen}
      onOpenChange={setConfirmOpen}
      title={t('common.discardTitle')}
      description={t('common.discardDescription')}
      confirmLabel={t('common.discard')}
      cancelLabel={t('common.keepEditing')}
      onConfirm={() => onOpenChange(false)}
    />
  )

  return { requestOpenChange, discardDialog }
}

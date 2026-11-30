import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  Cloud,
  Database,
  Download,
  KeyRound,
  Languages,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
} from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { toast } from 'sonner'
import { useAuthStore } from '../auth/authStore'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Separator } from '../components/ui/separator'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../components/ui/sheet'
import { db } from '../db/db'
import { syncNow } from '../sync/engine'
import { useSyncStore } from '../sync/status'
import { useConflictCount, usePendingCount } from '../sync/useSync'
import { useLanguage } from '../i18n'
import { useFormatters } from '../i18n/useFormatters'
import { useThemeStore } from '../lib/theme'
import {
  configureSyncChannel,
  requestSyncNotificationPermission,
  setSyncNotificationsEnabled,
  syncNotificationsEnabled,
} from '../platform/notifications'

function SettingsRow({
  icon,
  title,
  description,
  value,
  onClick,
}: {
  icon: ReactNode
  title: string
  description: string
  value?: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/40"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{description}</span>
      </span>
      {value && <span className="max-w-[9rem] truncate text-xs text-muted-foreground">{value}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  )
}

export function SettingsPage() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLanguage()
  const { formatDateTime, formatRelative } = useFormatters()
  const auth = useAuthStore()
  const syncState = useSyncStore((store) => store.state)
  const lastSync = useSyncStore((store) => store.lastSync)
  const pending = usePendingCount()
  const conflicts = useConflictCount()
  const themeMode = useThemeStore((state) => state.mode)
  const cycleTheme = useThemeStore((state) => state.cycleMode)
  const [credentialsOpen, setCredentialsOpen] = useState(false)
  const [conflictsOpen, setConflictsOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [baseUrl, setBaseUrl] = useState(auth.baseUrl)
  const [apiKey, setApiKey] = useState(auth.apiKey)
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncNotifications, setSyncNotifications] = useState(() => syncNotificationsEnabled())
  const native = Capacitor.isNativePlatform()

  useEffect(() => {
    setBaseUrl(auth.baseUrl)
    setApiKey(auth.apiKey)
  }, [auth.baseUrl, auth.apiKey])

  const conflictRows = useLiveQuery(
    () => db.conflicts.orderBy('id').reverse().limit(50).toArray(),
    [],
    [],
  )

  const maskedKey = useMemo(() => {
    if (!auth.apiKey) return t('settings.notConfigured')
    return `${auth.apiKey.slice(0, 3)}••••${auth.apiKey.slice(-3)}`
  }, [auth.apiKey, t])

  const saveCredentials = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const ok = await auth.save(baseUrl, apiKey)
      if (ok) {
        toast.success(t('settings.toasts.validated'))
        setCredentialsOpen(false)
      } else {
        toast.error(useAuthStore.getState().error ?? t('settings.toasts.validationFailed'))
      }
    } finally {
      setSaving(false)
    }
  }

  const toggleSyncNotifications = async () => {
    const next = !syncNotifications
    if (next) {
      const granted = await requestSyncNotificationPermission()
      if (!granted) {
        toast.error(t('settings.toasts.notificationPermission'))
        return
      }
      await configureSyncChannel()
    }
    setSyncNotificationsEnabled(next)
    setSyncNotifications(next)
  }

  const manualSync = async () => {
    setSyncing(true)
    try {
      await syncNow('settings')
      if (useSyncStore.getState().state === 'idle') toast.success(t('settings.toasts.synced'))
    } finally {
      setSyncing(false)
    }
  }

  const exportData = async () => {
    const [todos, shopping, outbox, meta, conflicts] = await Promise.all([
      db.todos.toArray(),
      db.shopping.toArray(),
      db.outbox.toArray(),
      db.meta.toArray(),
      db.conflicts.toArray(),
    ])
    const payload = {
      schema_version: 1,
      exported_at: new Date().toISOString(),
      todos,
      shopping,
      outbox,
      meta,
      conflicts,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `kh-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(t('settings.toasts.exported'))
  }

  const clearLocal = async () => {
    if (
      !window.confirm(t('settings.clearConfirm'))
    ) {
      return
    }
    await db.delete()
    window.location.reload()
  }

  return (
    <>
      <PageHeader eyebrow={t('settings.eyebrow')} title={t('settings.title')} />
      <SyncStatus />

      <section className="mb-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={<Cloud className="h-4 w-4" />}
          title={t('settings.server')}
          description={auth.baseUrl.replace(/^https?:\/\//, '')}
          value={
            auth.status === 'ready'
              ? auth.offline
                ? t('common.offline')
                : t('common.connected')
              : '—'
          }
          onClick={() => setCredentialsOpen(true)}
        />
        <Separator />
        <SettingsRow
          icon={<KeyRound className="h-4 w-4" />}
          title={t('settings.apiKey')}
          description={t('settings.storedOnDevice')}
          value={maskedKey}
          onClick={() => setCredentialsOpen(true)}
        />
        <Separator />
        <SettingsRow
          icon={<RefreshCw className="h-4 w-4" />}
          title={t('settings.sync')}
          description={
            syncState === 'syncing'
              ? t('settings.syncingNow')
              : t('settings.lastSync', { relative: formatRelative(lastSync) })
          }
          value={t('settings.pending', { count: pending })}
          onClick={() => void manualSync()}
        />
      </section>

      <section className="mb-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={themeMode === 'system' ? <Monitor className="h-4 w-4" /> : themeMode === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          title={t('settings.theme')}
          description={t('settings.themeDescription')}
          value={
            themeMode === 'system'
              ? t('common.system')
              : themeMode === 'dark'
                ? t('common.dark')
                : t('common.light')
          }
          onClick={cycleTheme}
        />
        <Separator />
        <SettingsRow
          icon={<Languages className="h-4 w-4" />}
          title={t('settings.language')}
          description={t('settings.languageDescription')}
          value={language === 'en' ? t('common.english') : t('common.spanish')}
          onClick={() => setLanguageOpen(true)}
        />
        <Separator />
        <SettingsRow
          icon={<AlertTriangle className="h-4 w-4" />}
          title={t('settings.conflicts')}
          description={t('settings.conflictsDescription')}
          value={String(conflicts)}
          onClick={() => setConflictsOpen(true)}
        />
        {native && (
          <>
            <Separator />
            <SettingsRow
              icon={<Bell className="h-4 w-4" />}
              title={t('settings.syncNotifications')}
              description={t('settings.syncNotificationsDescription')}
              value={syncNotifications ? t('settings.enabled') : t('settings.disabled')}
              onClick={() => void toggleSyncNotifications()}
            />
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={<Download className="h-4 w-4" />}
          title={t('settings.exportBackup')}
          description={t('settings.exportDescription')}
          onClick={() => void exportData()}
        />
        <Separator />
        <SettingsRow
          icon={<Trash2 className="h-4 w-4" />}
          title={t('settings.clearLocal')}
          description={t('settings.clearLocalDescription')}
          onClick={() => void clearLocal()}
        />
      </section>

      {auth.backend && (
        <section className="mt-4 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground shadow-sm">
          <div className="flex items-center justify-between">
            <span>{t('settings.backend')}</span>
            <Badge variant="outline">{auth.backend.version}</Badge>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span>{t('settings.serverCounts')}</span>
            <span className="tabular">
              {auth.backend.todoCount} / {auth.backend.shoppingCount}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span>{t('settings.serverTime')}</span>
            <span>{formatDateTime(auth.backend.serverTime)}</span>
          </div>
          {auth.backend.lastRefreshError && (
            <p className="mt-2 rounded-md bg-destructive/10 px-2 py-1 text-destructive">
              {auth.backend.lastRefreshError}
            </p>
          )}
        </section>
      )}

      <div className="mt-6 flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span>{t('settings.versionLabel')}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1 font-medium"
          onClick={() => void manualSync()}
          disabled={syncing}
        >
          <RefreshCw className={syncing ? 'h-3 w-3 animate-spin' : 'h-3 w-3'} />
          {t('settings.syncNow')}
        </button>
      </div>

      <Sheet open={credentialsOpen} onOpenChange={setCredentialsOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('settings.credentials.title')}</SheetTitle>
            <SheetDescription>{t('settings.credentials.description')}</SheetDescription>
          </SheetHeader>
          <form onSubmit={saveCredentials} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="settings-base">{t('settings.credentials.server')}</Label>
              <Input
                id="settings-base"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-key">{t('settings.credentials.apiKey')}</Label>
              <Input
                id="settings-key"
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
              />
            </div>
            {auth.error && (
              <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {auth.error}
              </p>
            )}
            <SheetFooter>
              <SheetClose asChild>
                <Button type="button" variant="outline">
                  {t('settings.credentials.cancel')}
                </Button>
              </SheetClose>
              <Button type="submit" disabled={saving || !apiKey.trim()}>
                {saving ? t('settings.credentials.saving') : t('settings.credentials.save')}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={conflictsOpen} onOpenChange={setConflictsOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('settings.conflictsSheet.title')}</SheetTitle>
            <SheetDescription>{t('settings.conflictsSheet.description')}</SheetDescription>
          </SheetHeader>
          {conflictRows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              {t('settings.conflictsSheet.empty')}
            </p>
          ) : (
            <div className="space-y-2">
              {conflictRows.map((conflict) => (
                <div
                  key={conflict.id}
                  className="rounded-lg border border-border bg-card px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {conflict.entity === 'todo' ? t('nav.tasks') : t('nav.shopping')} ·{' '}
                      {conflict.entityId}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (conflict.id !== undefined) void db.conflicts.delete(conflict.id)
                      }}
                    >
                      {t('settings.conflictsSheet.dismiss')}
                    </Button>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {t(`errors.${conflict.reason}`, { defaultValue: conflict.reason })} ·{' '}
                    {formatDateTime(conflict.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={languageOpen} onOpenChange={setLanguageOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('settings.language')}</SheetTitle>
            <SheetDescription>{t('settings.languageDescription')}</SheetDescription>
          </SheetHeader>
          <div className="space-y-2">
            {(['en', 'es'] as const).map((option) => (
              <Button
                key={option}
                type="button"
                variant={language === option ? 'default' : 'outline'}
                className="w-full justify-between"
                onClick={() => {
                  void setLanguage(option).then(() => configureSyncChannel())
                  setLanguageOpen(false)
                }}
              >
                <span>{option === 'en' ? t('common.english') : t('common.spanish')}</span>
                {language === option && <span aria-hidden>✓</span>}
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

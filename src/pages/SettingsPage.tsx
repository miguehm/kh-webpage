import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Languages,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Smartphone,
  Sun,
  Trash2,
  UserRound,
} from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { toast } from 'sonner'
import { createDevice, listDevices, revokeDevice } from '../api/auth'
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
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '../components/ui/sheet'
import { db } from '../db/db'
import type { DeviceSession } from '../domain/types'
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
  const [accountOpen, setAccountOpen] = useState(false)
  const [devicesOpen, setDevicesOpen] = useState(false)
  const [conflictsOpen, setConflictsOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [baseUrl, setBaseUrl] = useState(auth.baseUrl)
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncNotifications, setSyncNotifications] = useState(() => syncNotificationsEnabled())
  const [devices, setDevices] = useState<DeviceSession[]>([])
  const [devicesLoading, setDevicesLoading] = useState(false)
  const [deviceError, setDeviceError] = useState<string | null>(null)
  const [deviceName, setDeviceName] = useState('kindle-casa')
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [creatingDevice, setCreatingDevice] = useState(false)
  const [revokingDevice, setRevokingDevice] = useState<string | null>(null)
  const native = Capacitor.isNativePlatform()

  useEffect(() => {
    setBaseUrl(auth.baseUrl)
  }, [auth.baseUrl])

  const conflictRows = useLiveQuery(
    () => db.conflicts.orderBy('id').reverse().limit(50).toArray(),
    [],
    [],
  )

  const saveServer = async (event: React.FormEvent) => {
    event.preventDefault()
    if (baseUrl.trim() === auth.baseUrl) {
      setAccountOpen(false)
      return
    }
    setSaving(true)
    try {
      await auth.changeBaseUrl(baseUrl)
      setAccountOpen(false)
      if (useAuthStore.getState().status === 'error') {
        toast.error(useAuthStore.getState().error ?? t('settings.toasts.validationFailed'))
      }
    } finally {
      setSaving(false)
    }
  }

  const loadDevices = async () => {
    setDevicesLoading(true)
    setDeviceError(null)
    try {
      const result = await listDevices()
      setDevices(result.devices)
    } catch (error) {
      setDeviceError(error instanceof Error ? error.message : t('settings.devices.loadFailed'))
    } finally {
      setDevicesLoading(false)
    }
  }

  const openDevices = () => {
    setDevicesOpen(true)
    setCreatedToken(null)
    setDeviceError(null)
    setDeviceName('kindle-casa')
    void loadDevices()
  }

  const createDeviceToken = async () => {
    const name = deviceName.trim()
    if (!name) return
    setCreatingDevice(true)
    setDeviceError(null)
    try {
      const result = await createDevice(name, 'kindle')
      setCreatedToken(result.access_token)
      toast.success(t('settings.devices.created'))
      await loadDevices()
    } catch (error) {
      setDeviceError(error instanceof Error ? error.message : t('settings.devices.createFailed'))
    } finally {
      setCreatingDevice(false)
    }
  }

  const copyCreatedToken = async () => {
    if (!createdToken) return
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(createdToken)
      } else {
        const area = document.createElement('textarea')
        area.value = createdToken
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.focus()
        area.select()
        const copied = document.execCommand('copy')
        document.body.removeChild(area)
        if (!copied) throw new Error('copy failed')
      }
      toast.success(t('settings.devices.copied'))
    } catch {
      toast.error(t('settings.devices.copyFailed'))
    }
  }

  const revokeSession = async (session: DeviceSession) => {
    setRevokingDevice(session.id)
    setDeviceError(null)
    try {
      await revokeDevice(session.id)
      if (session.current) {
        await auth.logout()
        setDevicesOpen(false)
        return
      }
      await loadDevices()
      toast.success(t('settings.devices.revoked'))
    } catch (error) {
      setDeviceError(error instanceof Error ? error.message : t('settings.devices.revokeFailed'))
    } finally {
      setRevokingDevice(null)
    }
  }

  const logout = async () => {
    await auth.logout()
    setAccountOpen(false)
  }

  const logoutAll = async () => {
    await auth.logoutAll()
    setAccountOpen(false)
    setDevicesOpen(false)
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
            auth.status === 'authenticated'
              ? auth.offline
                ? t('common.offline')
                : t('common.connected')
              : '—'
          }
          onClick={() => setAccountOpen(true)}
        />
        {auth.authEnabled && (
          <>
            <Separator />
            <SettingsRow
              icon={<UserRound className="h-4 w-4" />}
              title={t('settings.account')}
              description={auth.username || t('settings.notSignedIn')}
              onClick={() => setAccountOpen(true)}
            />
            {auth.deviceTokens && (
              <>
                <Separator />
                <SettingsRow
                  icon={<Smartphone className="h-4 w-4" />}
                  title={t('settings.devices.title')}
                  description={t('settings.devices.description')}
                  onClick={openDevices}
                />
              </>
            )}
          </>
        )}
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

      <Sheet open={accountOpen} onOpenChange={setAccountOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('settings.account')}</SheetTitle>
            <SheetDescription>{t('settings.accountDescription')}</SheetDescription>
          </SheetHeader>
          <form onSubmit={saveServer} className="space-y-4">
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
            {auth.username && (
              <p className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                {t('settings.signedInAs', { username: auth.username })}
              </p>
            )}
            {auth.error && (
              <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {auth.error}
              </p>
            )}
            <SheetFooter>
              <Button type="button" variant="outline" onClick={() => void logout()}>
                <LogOut className="h-4 w-4" />
                {t('settings.logout')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? t('settings.credentials.saving') : t('settings.credentials.save')}
              </Button>
            </SheetFooter>
          </form>
          <div className="mt-5 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start text-destructive"
              onClick={() => void logoutAll()}
            >
              <LogOut className="h-4 w-4" />
              {t('settings.logoutAll')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={devicesOpen} onOpenChange={setDevicesOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('settings.devices.title')}</SheetTitle>
            <SheetDescription>{t('settings.devices.description')}</SheetDescription>
          </SheetHeader>

          <div className="space-y-2">
            <Label htmlFor="device-name">{t('settings.devices.name')}</Label>
            <div className="flex gap-2">
              <Input
                id="device-name"
                value={deviceName}
                onChange={(event) => setDeviceName(event.target.value)}
                placeholder="kindle-casa"
              />
              <Button
                type="button"
                onClick={() => void createDeviceToken()}
                disabled={creatingDevice || !deviceName.trim()}
              >
                <Plus className="h-4 w-4" />
                {t('settings.devices.create')}
              </Button>
            </div>
          </div>

          {deviceError && (
            <p className="mt-3 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {deviceError}
            </p>
          )}

          {createdToken && (
            <div className="mt-4 rounded-lg border border-border bg-secondary/40 p-3">
              <p className="text-xs font-semibold">{t('settings.devices.tokenTitle')}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {t('settings.devices.tokenOnce')}
              </p>
              <div className="mt-2 flex gap-2">
                <Input readOnly value={createdToken} className="font-mono text-[10px]" />
                <Button type="button" variant="outline" size="icon" onClick={() => void copyCreatedToken()}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          <Separator className="my-4" />

          {devicesLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t('settings.devices.loading')}
            </p>
          ) : devices.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              {t('settings.devices.empty')}
            </p>
          ) : (
            <div className="space-y-2">
              {devices.map((session) => (
                <div
                  key={session.id}
                  className="rounded-lg border border-border bg-card px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold">{session.name}</span>
                        <Badge variant="outline">{session.kind}</Badge>
                        {session.current && <Badge>{t('settings.devices.current')}</Badge>}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {session.client ?? '—'} · {formatDateTime(session.expires_at)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={revokingDevice === session.id}
                      onClick={() => void revokeSession(session)}
                      title={t('settings.devices.revoke')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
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

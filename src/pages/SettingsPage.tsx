import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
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
import { version as appVersion } from '../../package.json'
import { createDevice, listDevices, revokeDevice } from '../api/auth'
import { useAuthStore } from '../auth/authStore'
import { PageHeader } from '../components/layout/PageHeader'
import { SyncStatus } from '../components/layout/SyncStatus'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { ConfirmSheet } from '../components/ui/confirm-sheet'
import { IconButton } from '../components/ui/icon-button'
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
import { useLocalShopping, useLocalTodos } from '../db/hooks'
import type { DeviceSession } from '../domain/types'
import { syncNow } from '../sync/engine'
import { useSyncStore } from '../sync/status'
import { useConflictCount, usePendingCount } from '../sync/useSync'
import { useLanguage } from '../i18n'
import { useFormatters } from '../i18n/useFormatters'
import { cn } from '../lib/cn'
import { useThemeStore, type ThemeMode } from '../lib/theme'
import {
  configureSyncChannel,
  requestSyncNotificationPermission,
  setSyncNotificationsEnabled,
  syncNotificationsEnabled,
} from '../platform/notifications'

type RowVariant = 'nav' | 'toggle' | 'action' | 'destructive'

/**
 * nav: opens a sheet (chevron). toggle: switch. action: runs now.
 * destructive: red, opens a ConfirmSheet. See DESIGN.md › Componentes.
 */
function SettingsRow({
  icon,
  title,
  description,
  value,
  onClick,
  variant = 'nav',
  checked = false,
  disabled = false,
}: {
  icon: ReactNode
  title: string
  description: string
  value?: string
  onClick?: () => void
  variant?: RowVariant
  checked?: boolean
  disabled?: boolean
}) {
  const destructive = variant === 'destructive'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      role={variant === 'toggle' ? 'switch' : undefined}
      aria-checked={variant === 'toggle' ? checked : undefined}
      aria-haspopup={variant === 'nav' || destructive ? 'dialog' : undefined}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60"
    >
      <span
        aria-hidden
        className={cn(
          'grid h-9 w-9 shrink-0 place-items-center rounded-lg',
          destructive ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-foreground/70',
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm font-semibold', destructive && 'text-destructive')}>
          {title}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{description}</span>
      </span>
      {value && (
        <span className="max-w-[9rem] shrink-0 truncate text-xs text-muted-foreground">
          {value}
        </span>
      )}
      {variant === 'toggle' && (
        <span
          aria-hidden
          className={cn(
            'relative h-6 w-10 shrink-0 rounded-full border-2 transition-colors',
            checked ? 'border-accent bg-accent' : 'border-control bg-card',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 h-4 w-4 rounded-full transition-transform',
              checked ? 'translate-x-[18px] bg-accent-foreground' : 'translate-x-0.5 bg-control',
            )}
          />
        </span>
      )}
      {variant === 'nav' && (
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
      )}
    </button>
  )
}

/** Single-choice list with a check on the selected option (theme, language). */
function OptionList<T extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string
  options: Array<{ value: T; label: string; icon?: ReactNode }>
  value: T
  onSelect: (value: T) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onSelect(option.value)}
          className={cn(
            'flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm font-medium transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            index > 0 && 'border-t border-border/70',
          )}
        >
          {option.icon && (
            <span aria-hidden className="text-muted-foreground">
              {option.icon}
            </span>
          )}
          <span className="flex-1">{option.label}</span>
          {value === option.value && <Check aria-hidden className="h-4 w-4 text-primary" />}
        </button>
      ))}
    </div>
  )
}

const themeIcon = (mode: ThemeMode) =>
  mode === 'system' ? (
    <Monitor className="h-4 w-4" />
  ) : mode === 'dark' ? (
    <Moon className="h-4 w-4" />
  ) : (
    <Sun className="h-4 w-4" />
  )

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
  const setThemeMode = useThemeStore((state) => state.setMode)
  const todos = useLocalTodos()
  const shopping = useLocalShopping()
  const [accountOpen, setAccountOpen] = useState(false)
  const [devicesOpen, setDevicesOpen] = useState(false)
  const [conflictsOpen, setConflictsOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [logoutAllOpen, setLogoutAllOpen] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<DeviceSession | null>(null)
  const [baseUrl, setBaseUrl] = useState(auth.baseUrl)
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncNotifications, setSyncNotifications] = useState(() => syncNotificationsEnabled())
  const [devices, setDevices] = useState<DeviceSession[]>([])
  const [devicesLoading, setDevicesLoading] = useState(false)
  const [deviceError, setDeviceError] = useState<string | null>(null)
  const [deviceName, setDeviceName] = useState(() => t('settings.devices.defaultName'))
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [creatingDevice, setCreatingDevice] = useState(false)
  const [revokingDevice, setRevokingDevice] = useState<string | null>(null)
  const native = Capacitor.isNativePlatform()
  const host = auth.baseUrl.replace(/^https?:\/\//, '')

  useEffect(() => {
    setBaseUrl(auth.baseUrl)
  }, [auth.baseUrl])

  const conflictRows = useLiveQuery(
    () => db.conflicts.orderBy('id').reverse().limit(50).toArray(),
    [],
    [],
  )
  const titles = useMemo(() => {
    const map = new Map<string, string>()
    for (const todo of todos ?? []) map.set(`todo:${todo.id}`, todo.title)
    for (const item of shopping ?? []) map.set(`shopping:${item.id}`, item.title)
    return map
  }, [todos, shopping])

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
    setDeviceName(t('settings.devices.defaultName'))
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
    const [todoRows, shoppingRows, outbox, meta, conflictList] = await Promise.all([
      db.todos.toArray(),
      db.shopping.toArray(),
      db.outbox.toArray(),
      db.meta.toArray(),
      db.conflicts.toArray(),
    ])
    const payload = {
      schema_version: 1,
      exported_at: new Date().toISOString(),
      todos: todoRows,
      shopping: shoppingRows,
      outbox,
      meta,
      conflicts: conflictList,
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
    await db.delete()
    window.location.reload()
  }

  const themeLabel =
    themeMode === 'system'
      ? t('common.system')
      : themeMode === 'dark'
        ? t('common.dark')
        : t('common.light')
  const connectionLabel =
    auth.status === 'authenticated'
      ? auth.offline
        ? t('common.offline')
        : t('common.connected')
      : undefined
  const busySyncing = syncing || syncState === 'syncing'

  return (
    <>
      <PageHeader eyebrow={t('settings.eyebrow')} title={t('settings.title')} />
      <SyncStatus />

      <section className="mb-4 overflow-hidden rounded-xl border border-border bg-card">
        {auth.authEnabled ? (
          <SettingsRow
            icon={<UserRound className="h-4 w-4" />}
            title={t('settings.account')}
            description={`${auth.username || t('settings.notSignedIn')} · ${host}`}
            value={connectionLabel}
            onClick={() => setAccountOpen(true)}
          />
        ) : (
          <SettingsRow
            icon={<UserRound className="h-4 w-4" />}
            title={t('settings.server')}
            description={host}
            value={connectionLabel}
            onClick={() => setAccountOpen(true)}
          />
        )}
        {auth.authEnabled && auth.deviceTokens && (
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
        <Separator />
        <SettingsRow
          variant="action"
          icon={
            <RefreshCw className={cn('h-4 w-4', busySyncing && 'motion-safe:animate-spin')} />
          }
          title={t('settings.syncNow')}
          description={
            syncState === 'syncing'
              ? t('settings.syncingNow')
              : t('settings.lastSync', { relative: formatRelative(lastSync) })
          }
          value={t('settings.pending', { count: pending })}
          disabled={syncing}
          onClick={() => void manualSync()}
        />
      </section>

      <section className="mb-4 overflow-hidden rounded-xl border border-border bg-card">
        <SettingsRow
          icon={themeIcon(themeMode)}
          title={t('settings.theme')}
          description={t('settings.themeDescription')}
          value={themeLabel}
          onClick={() => setThemeOpen(true)}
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
              variant="toggle"
              icon={<Bell className="h-4 w-4" />}
              title={t('settings.syncNotifications')}
              description={t('settings.syncNotificationsDescription')}
              checked={syncNotifications}
              onClick={() => void toggleSyncNotifications()}
            />
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <SettingsRow
          variant="action"
          icon={<Download className="h-4 w-4" />}
          title={t('settings.exportBackup')}
          description={t('settings.exportDescription')}
          onClick={() => void exportData()}
        />
        <Separator />
        <SettingsRow
          variant="destructive"
          icon={<Trash2 className="h-4 w-4" />}
          title={t('settings.clearLocal')}
          description={t('settings.clearLocalDescription')}
          onClick={() => setClearOpen(true)}
        />
      </section>

      {auth.backend && (
        <details className="group mt-4 rounded-xl border border-border bg-card text-xs text-muted-foreground">
          <summary className="text-overline flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            {t('settings.diagnostics')}
            <ChevronDown
              aria-hidden
              className="h-4 w-4 transition-transform motion-safe:duration-150 group-open:rotate-180"
            />
          </summary>
          <dl className="space-y-2 px-4 pb-4">
            <div className="flex items-center justify-between">
              <dt>{t('settings.backend')}</dt>
              <dd>
                <Badge variant="outline">{auth.backend.version}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>{t('settings.serverCounts')}</dt>
              <dd className="tabular">
                {auth.backend.todoCount} / {auth.backend.shoppingCount}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>{t('settings.serverTime')}</dt>
              <dd>{formatDateTime(auth.backend.serverTime)}</dd>
            </div>
          </dl>
          {auth.backend.lastRefreshError && (
            <p className="mx-4 mb-4 rounded-md bg-destructive/10 px-2 py-1 text-destructive">
              {auth.backend.lastRefreshError}
            </p>
          )}
        </details>
      )}

      <p className="mt-6 px-1 text-center text-xs text-muted-foreground">
        {t('settings.versionLabel', { version: appVersion })}
      </p>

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
              <p
                role="alert"
                className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                {auth.error}
              </p>
            )}
            <SheetFooter>
              <Button type="button" variant="outline" onClick={() => void logout()}>
                <LogOut aria-hidden className="h-4 w-4" />
                {t('settings.logout')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? t('settings.credentials.saving') : t('settings.credentials.save')}
              </Button>
            </SheetFooter>
          </form>
          {auth.authEnabled && (
            <div className="mt-5 border-t border-border pt-4">
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start text-destructive"
                onClick={() => setLogoutAllOpen(true)}
              >
                <LogOut aria-hidden className="h-4 w-4" />
                {t('settings.logoutAll')}
              </Button>
            </div>
          )}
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
                placeholder={t('settings.devices.defaultName')}
              />
              <Button
                type="button"
                onClick={() => void createDeviceToken()}
                disabled={creatingDevice || !deviceName.trim()}
              >
                <Plus aria-hidden className="h-4 w-4" />
                {t('settings.devices.create')}
              </Button>
            </div>
          </div>

          {deviceError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
            >
              {deviceError}
            </p>
          )}

          {createdToken && (
            <div className="mt-4 rounded-lg border border-border bg-secondary/40 p-3">
              <p className="text-xs font-semibold">{t('settings.devices.tokenTitle')}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('settings.devices.tokenOnce')}
              </p>
              <div className="mt-2 flex gap-2">
                <Input
                  readOnly
                  value={createdToken}
                  aria-label={t('settings.devices.tokenTitle')}
                  className="font-mono text-xs"
                />
                <IconButton
                  variant="outline"
                  aria-label={t('settings.devices.copy')}
                  onClick={() => void copyCreatedToken()}
                >
                  <Copy aria-hidden className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
          )}

          <Separator className="my-4" />

          {devicesLoading ? (
            <p role="status" className="py-6 text-center text-sm text-muted-foreground">
              {t('settings.devices.loading')}
            </p>
          ) : devices.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              {t('settings.devices.empty')}
            </p>
          ) : (
            <ul className="space-y-2">
              {devices.map((session) => (
                <li key={session.id} className="rounded-lg border border-border bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">{session.name}</span>
                        <Badge variant="outline">{session.kind}</Badge>
                        {session.current && <Badge>{t('settings.devices.current')}</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {session.client ? `${session.client} · ` : ''}
                        {formatDateTime(session.expires_at)}
                      </p>
                    </div>
                    <IconButton
                      className="text-destructive"
                      disabled={revokingDevice === session.id}
                      onClick={() => setRevokeTarget(session)}
                      aria-label={t('settings.devices.revokeNamed', { name: session.name })}
                    >
                      <Trash2 aria-hidden className="h-4 w-4" />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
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
            <ul className="space-y-2">
              {conflictRows.map((conflict) => (
                <li key={conflict.id} className="rounded-lg border border-border bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold">
                      {conflict.entity === 'todo' ? t('nav.tasks') : t('nav.shopping')} ·{' '}
                      {titles.get(`${conflict.entity}:${conflict.entityId}`) ??
                        conflict.entityId.slice(0, 8)}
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
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t(`errors.${conflict.reason}`, { defaultValue: conflict.reason })} ·{' '}
                    {formatDateTime(conflict.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={themeOpen} onOpenChange={setThemeOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('settings.theme')}</SheetTitle>
            <SheetDescription>{t('settings.themeDescription')}</SheetDescription>
          </SheetHeader>
          <OptionList<ThemeMode>
            label={t('settings.theme')}
            value={themeMode}
            options={(['system', 'light', 'dark'] as const).map((mode) => ({
              value: mode,
              label: t(`common.${mode}`),
              icon: themeIcon(mode),
            }))}
            onSelect={(mode) => {
              setThemeMode(mode)
              setThemeOpen(false)
            }}
          />
        </SheetContent>
      </Sheet>

      <Sheet open={languageOpen} onOpenChange={setLanguageOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('settings.language')}</SheetTitle>
            <SheetDescription>{t('settings.languageDescription')}</SheetDescription>
          </SheetHeader>
          <OptionList<'en' | 'es'>
            label={t('settings.language')}
            value={language === 'en' ? 'en' : 'es'}
            options={[
              { value: 'en', label: t('common.english') },
              { value: 'es', label: t('common.spanish') },
            ]}
            onSelect={(option) => {
              void setLanguage(option).then(() => configureSyncChannel())
              setLanguageOpen(false)
            }}
          />
        </SheetContent>
      </Sheet>

      <ConfirmSheet
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('settings.clearConfirmTitle')}
        description={t('settings.clearConfirm')}
        confirmLabel={t('settings.clearConfirmAction')}
        onConfirm={clearLocal}
      />

      <ConfirmSheet
        open={logoutAllOpen}
        onOpenChange={setLogoutAllOpen}
        title={t('settings.logoutAllConfirmTitle')}
        description={t('settings.logoutAllConfirmDescription')}
        confirmLabel={t('settings.logoutAll')}
        onConfirm={logoutAll}
      />

      <ConfirmSheet
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null)
        }}
        title={t('settings.devices.revokeConfirmTitle', { name: revokeTarget?.name ?? '' })}
        description={
          revokeTarget?.current
            ? t('settings.devices.revokeCurrentDescription')
            : t('settings.devices.revokeConfirmDescription')
        }
        confirmLabel={t('settings.devices.revoke')}
        onConfirm={async () => {
          if (revokeTarget) await revokeSession(revokeTarget)
        }}
      />
    </>
  )
}

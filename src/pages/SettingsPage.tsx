import { useEffect, useMemo, useState } from 'react'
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
import { formatDateTime, formatRelative } from '../domain/dates'
import { syncNow } from '../sync/engine'
import { useSyncStore } from '../sync/status'
import { useConflictCount, usePendingCount } from '../sync/useSync'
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
  const auth = useAuthStore()
  const syncState = useSyncStore((store) => store.state)
  const lastSync = useSyncStore((store) => store.lastSync)
  const pending = usePendingCount()
  const conflicts = useConflictCount()
  const themeMode = useThemeStore((state) => state.mode)
  const cycleTheme = useThemeStore((state) => state.cycleMode)
  const [credentialsOpen, setCredentialsOpen] = useState(false)
  const [conflictsOpen, setConflictsOpen] = useState(false)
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
    if (!auth.apiKey) return 'sin configurar'
    return `${auth.apiKey.slice(0, 3)}••••${auth.apiKey.slice(-3)}`
  }, [auth.apiKey])

  const saveCredentials = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const ok = await auth.save(baseUrl, apiKey)
      if (ok) {
        toast.success('Conexión validada')
        setCredentialsOpen(false)
      } else {
        toast.error(useAuthStore.getState().error ?? 'No se pudo validar la conexión')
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
        toast.error('No se concedió permiso para las notificaciones')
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
      if (useSyncStore.getState().state === 'idle') toast.success('Sincronizado')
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
    toast.success('Copia exportada')
  }

  const clearLocal = async () => {
    if (
      !window.confirm(
        'Se borrarán las tareas, compras y cambios pendientes de este dispositivo. La API key se conserva.',
      )
    ) {
      return
    }
    await db.delete()
    window.location.reload()
  }

  return (
    <>
      <PageHeader eyebrow="Kh" title="Ajustes" />
      <SyncStatus />

      <section className="mb-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={<Cloud className="h-4 w-4" />}
          title="Servidor"
          description={auth.baseUrl.replace(/^https?:\/\//, '')}
          value={auth.status === 'ready' ? (auth.offline ? 'Offline' : 'Conectado') : auth.status}
          onClick={() => setCredentialsOpen(true)}
        />
        <Separator />
        <SettingsRow
          icon={<KeyRound className="h-4 w-4" />}
          title="API key"
          description="Guardada en este dispositivo"
          value={maskedKey}
          onClick={() => setCredentialsOpen(true)}
        />
        <Separator />
        <SettingsRow
          icon={<RefreshCw className="h-4 w-4" />}
          title="Sincronización"
          description={
            syncState === 'syncing'
              ? 'Sincronizando…'
              : `Última: ${formatRelative(lastSync)}`
          }
          value={`${pending} pendientes`}
          onClick={() => void manualSync()}
        />
      </section>

      <section className="mb-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={themeMode === 'system' ? <Monitor className="h-4 w-4" /> : themeMode === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          title="Tema"
          description="Claro, oscuro o sistema"
          value={themeMode === 'system' ? 'Sistema' : themeMode === 'dark' ? 'Oscuro' : 'Claro'}
          onClick={cycleTheme}
        />
        <Separator />
        <SettingsRow
          icon={<AlertTriangle className="h-4 w-4" />}
          title="Conflictos"
          description="Cambios que perdieron contra el servidor"
          value={String(conflicts)}
          onClick={() => setConflictsOpen(true)}
        />
        {native && (
          <>
            <Separator />
            <SettingsRow
              icon={<Bell className="h-4 w-4" />}
              title="Avisos de sync"
              description="Notificación silenciosa al sincronizar en segundo plano"
              value={syncNotifications ? 'Activados' : 'Desactivados'}
              onClick={() => void toggleSyncNotifications()}
            />
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <SettingsRow
          icon={<Download className="h-4 w-4" />}
          title="Exportar copia"
          description="Descarga un JSON con tus datos locales"
          onClick={() => void exportData()}
        />
        <Separator />
        <SettingsRow
          icon={<Trash2 className="h-4 w-4" />}
          title="Borrar datos locales"
          description="Mantiene la API key; borra tareas y compras"
          onClick={() => void clearLocal()}
        />
      </section>

      {auth.backend && (
        <section className="mt-4 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground shadow-sm">
          <div className="flex items-center justify-between">
            <span>Backend</span>
            <Badge variant="outline">{auth.backend.version}</Badge>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span>Tareas / compras en servidor</span>
            <span className="tabular">
              {auth.backend.todoCount} / {auth.backend.shoppingCount}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span>Servidor</span>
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
        <span>Kh 0.1.0</span>
        <button
          type="button"
          className="inline-flex items-center gap-1 font-medium"
          onClick={() => void manualSync()}
          disabled={syncing}
        >
          <RefreshCw className={syncing ? 'h-3 w-3 animate-spin' : 'h-3 w-3'} />
          Sincronizar ahora
        </button>
      </div>

      <Sheet open={credentialsOpen} onOpenChange={setCredentialsOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Servidor y API key</SheetTitle>
            <SheetDescription>
              Se validan contra <code>/v1/status</code> antes de guardar.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={saveCredentials} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="settings-base">Servidor</Label>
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
              <Label htmlFor="settings-key">API key</Label>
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
                  Cancelar
                </Button>
              </SheetClose>
              <Button type="submit" disabled={saving || !apiKey.trim()}>
                {saving ? 'Validando…' : 'Guardar'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={conflictsOpen} onOpenChange={setConflictsOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Conflictos</SheetTitle>
            <SheetDescription>
              Cambios locales que el servidor rechazó. Se conserva la versión
              del servidor y aquí queda el registro.
            </SheetDescription>
          </SheetHeader>
          {conflictRows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              No hay conflictos.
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
                      {conflict.entity} · {conflict.entityId}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (conflict.id !== undefined) void db.conflicts.delete(conflict.id)
                      }}
                    >
                      Descartar
                    </Button>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {conflict.reason} · {formatDateTime(conflict.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

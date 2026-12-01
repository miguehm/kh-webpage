import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { useAuthStore } from './auth/authStore'
import { AppShell } from './components/layout/AppShell'
import { OnboardingPage } from './pages/OnboardingPage'
import { SettingsPage } from './pages/SettingsPage'
import { ShoppingPage } from './pages/ShoppingPage'
import { SubtasksPage } from './pages/SubtasksPage'
import { TodosPage } from './pages/TodosPage'
import { startSync } from './sync/engine'
import { requestPersistence } from './platform/storage'
import { setupBackgroundSync } from './platform/backgroundTask'
import { configureSyncChannel } from './platform/notifications'
import { useAndroidBackButton } from './platform/backButton'

function Splash() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <img src="/icons/icon.svg" alt="" className="h-14 w-14 rounded-2xl shadow-sm" />
        <p className="font-display text-4xl leading-none">Kh</p>
      </div>
    </main>
  )
}

export function App() {
  const { i18n, t } = useTranslation()
  useAndroidBackButton()
  const hydrated = useAuthStore((state) => state.hydrated)
  const authEnabled = useAuthStore((state) => state.authEnabled)
  const status = useAuthStore((state) => state.status)
  const offline = useAuthStore((state) => state.offline)
  const hydrate = useAuthStore((state) => state.hydrate)

  useEffect(() => {
    document.documentElement.lang = i18n.language
    document.title = t('app.title')
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', t('app.description'))
  }, [i18n.language, t])

  useEffect(() => {
    void hydrate()
    void requestPersistence()
    setupBackgroundSync()
    void configureSyncChannel()
  }, [hydrate])

  useEffect(() => {
    if (!authEnabled || status !== 'authenticated') return
    return startSync()
  }, [authEnabled, status])

  if (!hydrated) return <Splash />

  if (authEnabled && status !== 'authenticated' && !offline) {
    return (
      <>
        <OnboardingPage />
        <Toaster position="top-center" />
      </>
    )
  }

  return (
    <>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/shopping" replace />} />
          <Route path="shopping" element={<ShoppingPage />} />
          <Route path="todos" element={<TodosPage />} />
          <Route path="todos/:taskId" element={<SubtasksPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/shopping" replace />} />
        </Route>
      </Routes>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: 'var(--color-card)',
            color: 'var(--color-foreground)',
            border: '1px solid var(--color-border)',
          },
        }}
      />
    </>
  )
}

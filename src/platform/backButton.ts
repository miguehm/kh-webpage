import { useEffect, useRef } from 'react'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Android hardware back: a subtask scope returns to the task list instead of
 * leaving the app. Everywhere else keep the normal history/app-exit behavior.
 */
export function useAndroidBackButton(): void {
  const navigate = useNavigate()
  const location = useLocation()
  const pathname = useRef(location.pathname)
  pathname.current = location.pathname

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let remove: (() => Promise<void>) | undefined
    let disposed = false

    void App.addListener('backButton', ({ canGoBack }) => {
      if (/^\/todos\/[^/]+\/?$/.test(pathname.current)) {
        navigate('/todos')
        return
      }
      if (canGoBack) {
        navigate(-1)
        return
      }
      void App.exitApp()
    }).then((handle) => {
      if (disposed) {
        void handle.remove()
        return
      }
      remove = () => handle.remove()
    })

    return () => {
      disposed = true
      void remove?.()
    }
  }, [navigate])
}

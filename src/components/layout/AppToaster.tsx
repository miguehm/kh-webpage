import { Toaster } from 'sonner'
import { useThemeStore } from '../../lib/theme'

export function AppToaster() {
  const theme = useThemeStore((state) => state.resolved)
  return (
    <Toaster
      position="top-center"
      theme={theme}
      toastOptions={{
        style: {
          background: 'var(--color-card)',
          color: 'var(--color-foreground)',
          border: '1px solid var(--color-border)',
        },
      }}
    />
  )
}

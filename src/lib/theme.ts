import { create } from 'zustand'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'kh.theme'

function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? systemTheme() : mode
}

function storedMode(): ThemeMode {
  try {
    const value = localStorage.getItem(KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // ignore
  }
  return 'system'
}

function applyResolved(theme: ResolvedTheme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.documentElement.style.colorScheme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#191714' : '#f6f1e7')
}

interface ThemeState {
  mode: ThemeMode
  resolved: ResolvedTheme
  setMode: (mode: ThemeMode) => void
  cycleMode: () => void
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'system',
  resolved: systemTheme(),
  setMode: (mode) => {
    const resolved = resolveTheme(mode)
    try {
      localStorage.setItem(KEY, mode)
    } catch {
      // ignore
    }
    applyResolved(resolved)
    set({ mode, resolved })
  },
  cycleMode: () => {
    const current = get().mode
    const next: ThemeMode =
      current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light'
    get().setMode(next)
  },
}))

let mediaListenerAttached = false

function ensureMediaListener(): void {
  if (mediaListenerAttached || typeof window === 'undefined' || !window.matchMedia) return
  mediaListenerAttached = true
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useThemeStore.getState().mode !== 'system') return
    const resolved = systemTheme()
    applyResolved(resolved)
    useThemeStore.setState({ resolved })
  })
}

export function initTheme(): ThemeMode {
  const mode = storedMode()
  const resolved = resolveTheme(mode)
  applyResolved(resolved)
  useThemeStore.setState({ mode, resolved })
  ensureMediaListener()
  return mode
}

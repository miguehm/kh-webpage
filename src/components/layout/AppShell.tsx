import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'

export function AppShell() {
  return (
    <div className="min-h-dvh bg-background">
      <div className="pt-safe mx-auto w-full max-w-xl px-4 pb-32">
        <Outlet />
      </div>
      <BottomNav />
    </div>
  )
}

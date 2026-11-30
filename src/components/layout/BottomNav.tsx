import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import { ListTodo, Settings, ShoppingBasket } from 'lucide-react'
import { cn } from '../../lib/cn'

const items = [
  { to: '/shopping', labelKey: 'nav.shopping', icon: ShoppingBasket },
  { to: '/todos', labelKey: 'nav.tasks', icon: ListTodo },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
]

export function BottomNav() {
  const { t } = useTranslation()
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/92 backdrop-blur-xl">
      <div className="pb-safe mx-auto flex w-full max-w-xl items-stretch justify-around px-2 pt-1.5">
        {items.map(({ to, labelKey, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={t(labelKey)}
            className={({ isActive }) =>
              cn(
                'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold tracking-wide transition-colors',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'grid h-8 w-12 place-items-center rounded-full transition-colors',
                    isActive && 'bg-primary/10',
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} />
                </span>
                {t(labelKey)}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

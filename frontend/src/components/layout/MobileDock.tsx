'use client'

import { createContext, useContext, useLayoutEffect, useState, useTransition, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Home, Calculator, Wallet, Tag, LayoutGrid, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useDockGlass } from './useDockGlass'

const MOBILE_TABS = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/analyse', label: 'Smart Pay', icon: Calculator },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
  { href: '/offers', label: 'Offers', icon: Tag },
]

type Toggle = (open: boolean) => void
type Actions = { search: Toggle; more: Toggle; expanded: boolean }
const Register = createContext<Dispatch<SetStateAction<Actions | null>>>(() => {})

// Only mounted workspaces supply sheet handlers. Auth and error routes have no dock.
export function useDockActions(search: Toggle, more: Toggle, expanded: boolean) {
  const register = useContext(Register)
  useLayoutEffect(() => {
    const entry: Actions = { search, more, expanded }
    register(entry)
    return () => register((prev) => (prev === entry ? null : prev))
  }, [register, search, more, expanded])
}

export function DockHost({ children }: { children: ReactNode }) {
  const [actions, register] = useState<Actions | null>(null)
  return (
    <Register.Provider value={register}>
      {children}
      <MobileDock actions={actions} />
    </Register.Provider>
  )
}

function MobileDock({ actions }: { actions: Actions | null }) {
  const pathname = usePathname()
  const router = useRouter()
  const [intent, setIntent] = useState('')
  const [pending, startTransition] = useTransition()
  const dock = useDockGlass(Boolean(actions) || pathname === '/', Boolean(actions))
  if (!actions && pathname !== '/') return null
  return (
    <nav
      ref={dock}
      aria-label={pathname === '/' ? 'Mobile home navigation' : 'Mobile navigation'}
      aria-busy={pending}
      data-mobile-dock=""
      className="md:hidden fixed bottom-3 inset-x-2 min-[380px]:inset-x-3 z-40 flex items-center gap-1.5 min-[380px]:gap-2.5 max-w-[460px] mx-auto safe-pb pointer-events-none"
    >
      <div className="smart-spatial-dock rounded-full p-1 grid grid-cols-4 flex-1 min-w-0 pointer-events-auto">
        {MOBILE_TABS.map((tab) => {
          const current = pathname === tab.href || pathname.startsWith(`${tab.href}/`)
          const active = pending ? intent === tab.href : current
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={current ? 'page' : undefined}
              data-selected={active}
              onClick={(event) => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                  return
                event.preventDefault()
                if (pathname === tab.href && !pending) {
                  window.scrollTo({ top: 0, behavior: 'instant' })
                  return
                }
                setIntent(tab.href)
                startTransition(() => router.push(tab.href))
              }}
              className={cn(
                'smart-dock-tab relative isolate flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10px] tracking-tight font-medium rounded-full focus-ring min-w-0',
                active
                  ? 'text-primary-600 dark:text-primary-400 font-semibold'
                  : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]',
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="smart-dock-selection absolute inset-0 -z-10 rounded-full"
                />
              )}
              <Icon aria-hidden="true" size={21} />
              <span className="relative max-w-full whitespace-normal text-center leading-[11px]">{tab.label}</span>
            </Link>
          )
        })}
      </div>
      {actions && (
        <>
          <button
            type="button"
            onClick={() => actions.search(true)}
            aria-label="Quick search"
            className="smart-spatial-dock w-11 h-11 min-[380px]:w-12 min-[380px]:h-12 rounded-full flex items-center justify-center text-[rgb(var(--text-primary))] shadow-card focus-ring shrink-0 pointer-events-auto"
          >
            <Search aria-hidden="true" size={21} />
          </button>
          <button
            type="button"
            onClick={() => actions.more(true)}
            aria-label="All workspaces"
            aria-expanded={actions.expanded}
            className="smart-spatial-dock w-11 h-11 min-[380px]:w-12 min-[380px]:h-12 rounded-full flex items-center justify-center text-[rgb(var(--text-primary))] shadow-card focus-ring shrink-0 pointer-events-auto"
          >
            <LayoutGrid aria-hidden="true" size={21} />
          </button>
        </>
      )}
    </nav>
  )
}

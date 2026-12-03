import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'
import { cx } from '../ui/primitives'
import { Close, Menu, PageBudget, PageBuilding, PageCollections, PageData, PageOverview, PageStatement } from '../ui/icons'
import { useData } from '../../state/DataContext'

export const NAV = [
  { to: '/', label: 'Overview', icon: PageOverview },
  { to: '/properties', label: 'Properties', icon: PageBuilding },
  { to: '/reports', label: 'Financial reports', icon: PageStatement },
  { to: '/budget', label: 'Budget vs. actual', icon: PageBudget },
  { to: '/collections', label: 'Collections', icon: PageCollections },
  { to: '/data', label: 'Data management', icon: PageData },
]

const isCurrent = (to: string, pathname: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to))

/** Desktop navigation: plain text tabs; the current page sits in a soft tinted fill. */
function TopNav() {
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center gap-0.5">
        {NAV.map(({ to, label }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cx(
                  'flex h-8 items-center rounded-[9px] px-3 text-[13.5px] transition-colors',
                  isActive ? 'bg-accent/[.07] font-medium text-ink ring-1 ring-accent/20 ring-inset' : 'text-ink-2 hover:bg-soft hover:text-ink',
                )
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * Phone navigation: a Menu button opening a grid of every page (icon over
 * label). Closes on a choice, on Escape and on a tap outside.
 */
function MenuGrid({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    panel.current?.querySelector<HTMLElement>('a[aria-current="page"], a')?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-40 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 bg-black/25" onClick={onClose} />
      <div ref={panel} className="absolute inset-x-3 top-3 rounded-[18px] border border-line bg-card p-3 shadow-pop">
        <div className="mb-2 flex items-center justify-between pl-2">
          <Logo />
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-[10px] text-muted hover:bg-soft" aria-label="Close navigation">
            <Close size={18} />
          </button>
        </div>
        <ul className="grid grid-cols-3 gap-1.5">
          {NAV.map(({ to, label, icon: Icon }) => {
            const current = isCurrent(to, pathname)
            return (
              <li key={to}>
                <Link
                  to={to}
                  onClick={onClose}
                  aria-current={current ? 'page' : undefined}
                  className={cx(
                    'flex h-[76px] flex-col items-center justify-center gap-2 rounded-xl px-1 text-center text-[12.5px] leading-tight',
                    current ? 'bg-accent/[.07] font-medium text-ink ring-1 ring-accent/20 ring-inset' : 'bg-soft/60 text-ink-2 hover:bg-soft',
                  )}
                >
                  <Icon size={18} className={current ? 'text-accent' : 'text-muted'} />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
        <div className="mt-3 flex items-center justify-between border-t border-line px-2 pt-3">
          <span className="text-[13px] text-muted">Theme</span>
          <ThemeToggle />
        </div>
      </div>
    </div>
  )
}

function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { pathname } = useLocation()
  const current = NAV.find((n) => isCurrent(n.to, pathname))
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-page/90 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:px-8 min-[112.5rem]:max-w-[1640px]">
        <Link to="/" aria-label="BoroughLedger overview" className="shrink-0 rounded-md">
          <Logo />
        </Link>
        <TopNav />
        <ThemeToggle className="ml-auto hidden lg:inline-flex" />
        <div className="ml-auto flex items-center gap-2 lg:hidden">
          {current && <span className="text-[13px] text-muted">{current.label}</span>}
          <button
            type="button"
            onClick={onOpenMenu}
            className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line-strong bg-card px-3 text-[13px] font-medium text-ink"
            aria-label="Open navigation"
          >
            <Menu />
            Menu
          </button>
        </div>
      </div>
    </header>
  )
}

/** Applies ?property=ID links (e.g. from alerts) to the global filter. */
function usePropertyQueryParam() {
  const [params, setParams] = useSearchParams()
  const { setPropertyId, properties } = useData()
  useEffect(() => {
    const id = params.get('property')
    if (id && properties.some((p) => p.id === id)) {
      setPropertyId(id)
      params.delete('property')
      setParams(params, { replace: true })
    }
  }, [params, setParams, setPropertyId, properties])
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const { pathname } = useLocation()
  usePropertyQueryParam()

  useEffect(() => {
    window.scrollTo(0, 0)
    setMenuOpen(false)
  }, [pathname])

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <TopBar onOpenMenu={() => setMenuOpen(true)} />
      {menuOpen && <MenuGrid onClose={closeMenu} />}
      <main
        id="main"
        className="mx-auto max-w-[1440px] px-4 pt-6 pb-10 sm:px-6 lg:px-8 lg:pt-7 min-[112.5rem]:max-w-[1640px] print:max-w-none print:p-0"
      >
        <Outlet />
      </main>
      <footer className="mx-auto max-w-[1440px] border-t border-line px-4 py-5 text-[12px] text-muted sm:px-6 lg:px-8 min-[112.5rem]:max-w-[1640px] print:hidden">
        BoroughLedger is a student portfolio project: simplified analytics, not accounting software. The demo buildings and figures are fictional.
      </footer>
    </div>
  )
}

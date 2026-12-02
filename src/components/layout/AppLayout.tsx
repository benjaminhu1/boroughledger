import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Building2,
  Database,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Scale,
  Wallet,
  X,
} from 'lucide-react'
import { Logo } from './Logo'
import { Button, Select, SegmentedControl, cx } from '../ui/primitives'
import { useData, useScope } from '../../state/DataContext'
import { formatMonth } from '../../lib/formatters'
import { downloadText } from '../../lib/csv'
import { fileSlug, propertySummaryCsv } from '../../lib/exports'

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/properties', label: 'Properties', icon: Building2 },
  { to: '/reports', label: 'Financial reports', icon: FileSpreadsheet },
  { to: '/budget', label: 'Budget vs. actual', icon: Scale },
  { to: '/collections', label: 'Collections', icon: Wallet },
  { to: '/data', label: 'Data management', icon: Database },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { source } = useData()
  return (
    <div className="flex h-full flex-col px-3 py-5">
      <Link to="/" onClick={onNavigate} className="mb-8 rounded-md px-2">
        <Logo />
      </Link>
      <p className="mb-2 px-3 text-[11.5px] text-[#86A096]">Workspace</p>
      <nav aria-label="Main">
        <ul className="flex flex-col gap-0.5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cx(
                    'flex items-center gap-2.5 rounded-md px-3 py-2 text-[13.5px] transition-colors',
                    isActive ? 'bg-sidebar-active font-medium text-white' : 'text-[#C5D3CC] hover:bg-sidebar-hover hover:text-white',
                  )
                }
              >
                <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.8} />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-auto border-t border-white/10 px-3 pt-4">
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-white">
          <span aria-hidden className={cx('size-1.5 rounded-full', source.kind === 'demo' ? 'bg-[#9CC3AC]' : 'bg-[#E3B877]')} />
          {source.kind === 'demo' ? 'Demo workspace' : 'Imported data'}
        </p>
        <p className="mt-1 text-[11.5px] break-words text-[#9DB3A8]" title={source.kind === 'imported' ? source.fileName : undefined}>
          {source.kind === 'demo' ? 'Fictional buildings, synthetic figures' : source.fileName}
        </p>
      </div>
    </div>
  )
}

function useBreadcrumb() {
  const { pathname } = useLocation()
  const { properties } = useData()
  const section = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))
  const crumbs = [{ label: 'Portfolio', to: '/' }]
  if (section && section.to !== '/') crumbs.push({ label: section.label, to: section.to })
  else crumbs.push({ label: 'Overview', to: '/' })
  const detail = pathname.match(/^\/properties\/([^/]+)/)
  if (detail) crumbs.push({ label: properties.find((p) => p.id === detail[1])?.name ?? detail[1], to: pathname })
  return crumbs
}

function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { properties, months, propertyId, setPropertyId, period, setMonth, setMode, source } = useData()
  const scope = useScope()
  const crumbs = useBreadcrumb()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const isDataPage = pathname.startsWith('/data')

  const onPropertyChange = (id: string) => {
    setPropertyId(id)
    // On the properties pages, the selector opens (or switches) a building
    if (pathname.startsWith('/properties')) navigate(id === 'all' ? '/properties' : `/properties/${id}`)
  }

  const exportSummary = () => {
    const csv = propertySummaryCsv(scope.periodRecords, scope.periodLabel, scope.periodEnd, scope.gaps)
    downloadText(`boroughledger-${fileSlug(scope.property?.name ?? 'portfolio', scope.periodLabel)}.csv`, csv)
  }

  const filters = !isDataPage && (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        label="Property"
        hideLabel
        value={propertyId}
        onChange={(e) => onPropertyChange(e.target.value)}
        className="w-full sm:w-52"
      >
        <option value="all">All properties ({properties.length})</option>
        {properties.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      <Select label="Reporting month" hideLabel value={period.month} onChange={(e) => setMonth(e.target.value)} className="min-w-0 flex-1 sm:w-40 sm:flex-none">
        {[...months].reverse().map((m) => (
          <option key={m} value={m}>
            {formatMonth(m)}
          </option>
        ))}
      </Select>
      <SegmentedControl
        label="Reporting period"
        value={period.mode}
        onChange={setMode}
        options={[
          { value: 'month', label: 'Month' },
          { value: 'ytd', label: 'YTD' },
        ]}
      />
    </div>
  )

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur print:hidden">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 md:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className="-ml-1 rounded-md p-2 text-ink hover:bg-mist lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </button>
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 truncate text-[13px] text-muted">
            {crumbs.map((c, i) => (
              <li key={c.to + i} className="flex items-center gap-1.5 truncate">
                {i > 0 && <span aria-hidden className="text-[#B7C1BC]">/</span>}
                {i === crumbs.length - 1 ? (
                  <span aria-current="page" className="truncate font-medium text-ink">
                    {c.label}
                  </span>
                ) : (
                  <Link to={c.to} className="hover:text-ink">
                    {c.label}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
        {/* Filters sit inline on wide screens and drop to their own row below xl */}
        {filters && <div className="order-last w-full xl:order-none xl:w-auto">{filters}</div>}
        {source.kind === 'demo' && (
          <span
            className="hidden items-center gap-1.5 rounded-md border border-dashed border-[#C9D0CC] px-2 py-1 text-[11.5px] text-muted sm:inline-flex"
            title="All buildings and figures are fictional"
          >
            Demo data
          </span>
        )}
        <Button variant="primary" onClick={exportSummary} disabled={scope.periodRecords.length === 0}>
          <Download aria-hidden className="size-4" />
          <span className="hidden sm:inline">Export report</span>
          <span className="sm:hidden">Export</span>
        </Button>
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
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { pathname } = useLocation()
  usePropertyQueryParam()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <div className="min-h-screen lg:pl-[220px] print:pl-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[220px] bg-sidebar lg:block print:hidden">
        <SidebarContent />
      </aside>
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-[#0f1d1b]/50" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[260px] bg-sidebar shadow-xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-3 rounded-md p-1.5 text-[#C5D3CC] hover:bg-sidebar-hover hover:text-white"
              aria-label="Close navigation"
              autoFocus
            >
              <X className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}
      <Header onOpenMenu={() => setDrawerOpen(true)} />
      <main id="main" className="mx-auto max-w-[1360px] px-4 py-6 md:px-8 md:py-7 print:max-w-none print:p-0">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-[1360px] px-4 pb-8 text-[12px] text-muted md:px-8 print:hidden">
        BoroughLedger is a student portfolio project. Simplified demonstration analytics, not accounting software. All buildings and
        figures in the demo dataset are fictional.
      </footer>
    </div>
  )
}

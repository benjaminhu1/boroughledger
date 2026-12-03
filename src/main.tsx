import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/public-sans'
import './index.css'
import { DataProvider } from './state/DataContext'
import { AppLayout } from './components/layout/AppLayout'
import { ErrorBoundary } from './components/layout/ErrorBoundary'
import { OverviewPage } from './pages/OverviewPage'
import { PropertiesPage } from './pages/PropertiesPage'
import { PropertyDetailPage } from './pages/PropertyDetailPage'
import { ReportsPage } from './pages/ReportsPage'
import { BudgetPage } from './pages/BudgetPage'
import { CollectionsPage } from './pages/CollectionsPage'
import { DataPage } from './pages/DataPage'
import { Card, EmptyState } from './components/ui/primitives'

function NotFound() {
  return (
    <Card>
      <EmptyState
        title="Page not found"
        action={
          <Link to="/" className="text-[13px] font-medium text-accent hover:underline">
            Go to the portfolio overview
          </Link>
        }
      >
        This address does not match any BoroughLedger page.
      </EmptyState>
    </Card>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <DataProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="properties" element={<PropertiesPage />} />
              <Route path="properties/:id" element={<PropertyDetailPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="budget" element={<BudgetPage />} />
              <Route path="collections" element={<CollectionsPage />} />
              <Route path="data" element={<DataPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DataProvider>
    </ErrorBoundary>
  </StrictMode>,
)

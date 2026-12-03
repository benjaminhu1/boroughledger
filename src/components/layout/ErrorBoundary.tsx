import { Component, type ReactNode } from 'react'

/**
 * Last-resort guard: if a page throws while rendering, show a way out
 * (reset to the demo data) instead of a blank screen. Nothing is sent
 * anywhere; the error is only logged to this browser's console.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('BoroughLedger render error:', error)
  }

  private reset = () => {
    localStorage.removeItem('boroughledger:dataset')
    localStorage.removeItem('boroughledger:filters')
    window.location.assign('/')
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="mx-auto mt-24 max-w-md rounded-[18px] border border-line bg-card p-6 shadow-card text-[14px]">
        <h1 className="text-[18px] font-semibold text-ink">This page could not be displayed</h1>
        <p className="mt-2 text-muted">
          Something in the active dataset or saved filters caused an error. Reloading the demo data and default filters usually fixes it.
        </p>
        <button type="button" onClick={this.reset} className="mt-4 h-9 rounded-[10px] bg-accent px-4 text-[13px] font-medium text-on-accent hover:bg-accent/90">
          Reset to demo data
        </button>
      </div>
    )
  }
}

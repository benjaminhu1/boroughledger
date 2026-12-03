/**
 * Colour theme: follow the system setting, or pin light or dark. The choice
 * is a data-theme attribute on <html>, which sets color-scheme; every colour
 * token is a light-dark() pair, so the whole app follows. public/theme-init.js
 * applies a saved choice before React loads.
 */
export type Theme = 'system' | 'light' | 'dark'

export const THEME_KEY = 'boroughledger:theme'

const listeners = new Set<() => void>()

export function readTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY)
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

function setAttribute(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)
}

export function applyTheme(theme: Theme) {
  setAttribute(theme)
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* storage full or blocked: the choice lasts for this visit only */
  }
  listeners.forEach((l) => l())
}

/**
 * For useSyncExternalStore: every toggle on the page shows the same choice,
 * and a change made in another tab is picked up here too.
 */
export function subscribeTheme(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY && e.key !== null) return
    setAttribute(readTheme())
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

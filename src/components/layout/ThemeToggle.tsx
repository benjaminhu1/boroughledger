import { useSyncExternalStore } from 'react'
import { applyTheme, readTheme, subscribeTheme, type Theme } from '../../lib/theme'
import { cx } from '../ui/primitives'
import { Monitor, Moon, Sun } from '../ui/icons'

const OPTIONS: { value: Theme; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light theme', Icon: Sun },
  { value: 'dark', label: 'Dark theme', Icon: Moon },
  { value: 'system', label: 'Match system theme', Icon: Monitor },
]

/**
 * Light / dark / system switch: a small segmented control of icons. The
 * choice is remembered in localStorage; "system" clears it and hands control
 * back to the operating system's setting.
 */
export function ThemeToggle({ className = 'inline-flex' }: { className?: string }) {
  // Shared store, so the top-bar and menu toggles never disagree
  const theme = useSyncExternalStore(subscribeTheme, readTheme)
  return (
    // Display comes from className, so a caller can hide it ("hidden lg:inline-flex")
    <div role="group" aria-label="Color theme" className={cx('h-8 rounded-[9px] bg-soft p-[3px]', className)}>
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          title={label}
          aria-pressed={theme === value}
          onClick={() => applyTheme(value)}
          className={cx(
            'grid w-7 place-items-center rounded-[7px] transition-colors',
            theme === value ? 'bg-card text-ink shadow-card ring-1 ring-line' : 'text-muted hover:text-ink',
          )}
        >
          <Icon size={14} />
        </button>
      ))}
    </div>
  )
}

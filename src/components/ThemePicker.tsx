import React from 'react'
import { THEMES, useTheme } from '../lib/theme'
import { Icon } from './icons'

/** To knapper: Nat og Dag */
export function ThemeGrid() {
  const { isDark, setTheme } = useTheme()
  return (
    <div className="theme-switch" role="group" aria-label="Farvetema">
      {THEMES.map((t) => (
        <button key={t.id} type="button" className="btn ghost" aria-pressed={t.dark === isDark} onClick={() => setTheme(t.id)}>
          <Icon name={t.dark ? 'moon' : 'sun'} size={18} />
          {t.name}
        </button>
      ))}
    </div>
  )
}

/** Ét tryk skifter mellem nat og dag */
export function ThemeButton({ className = 'icon-btn' }: { className?: string; label?: string }) {
  const { isDark, toggle } = useTheme()
  const label = isDark ? 'Skift til dag' : 'Skift til nat'
  return (
    <button type="button" className={className} onClick={toggle} aria-label={label} title={label}>
      <Icon name={isDark ? 'sun' : 'moon'} size={20} />
    </button>
  )
}

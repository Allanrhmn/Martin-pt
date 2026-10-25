import React, { useState } from 'react'
import { THEMES, useTheme } from '../lib/theme'
import { Modal } from './ui'
import { Icon } from './icons'

function Swatch({ bg, accent, dark }: { bg: string; accent: string; dark: boolean }) {
  const ink = dark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)'
  return (
    <span className="theme-swatch" style={{ background: `radial-gradient(120% 90% at 100% 0%, ${accent}40, transparent 60%), ${bg}` }}>
      <em style={{ background: accent }} />
      <i style={{ background: ink }} />
      <i style={{ background: ink }} />
    </span>
  )
}

export function ThemeGrid({ onPick }: { onPick?: () => void }) {
  const { theme, setTheme } = useTheme()
  return (
    <div className="theme-grid">
      {THEMES.map((t) => (
        <button key={t.id} type="button" className="theme-opt" aria-pressed={theme === t.id} onClick={() => (setTheme(t.id), onPick?.())}>
          <Swatch bg={t.bg} accent={t.accent} dark={t.dark} />
          <b>{t.name}</b>
        </button>
      ))}
    </div>
  )
}

/** Knap, der åbner temavælgeren */
export function ThemeButton({ className = 'icon-btn', label }: { className?: string; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label="Vælg farvetema">
        <Icon name="palette" size={label ? 18 : 20} />
        {label}
      </button>
      {open && (
        <Modal title="Farvetema" onClose={() => setOpen(false)}>
          <ThemeGrid onPick={() => setOpen(false)} />
        </Modal>
      )}
    </>
  )
}

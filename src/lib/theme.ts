import { useEffect, useState } from 'react'

// Nat og dag. "system" følger telefonens lys/mørk-indstilling, indtil man selv trykker.
export type ThemeId = 'system' | 'dark' | 'light'

export const THEMES: { id: Exclude<ThemeId, 'system'>; name: string; dark: boolean; bg: string; accent: string }[] = [
  { id: 'dark', name: 'Nat', dark: true, bg: '#0a0909', accent: '#e5262b' },
  { id: 'light', name: 'Dag', dark: false, bg: '#f3f1f0', accent: '#d71f26' },
]

const KEY = 'martinpt.theme'
const listeners = new Set<(t: ThemeId) => void>()

function read(): ThemeId {
  try {
    const v = localStorage.getItem(KEY) as ThemeId | null
    return v && THEMES.some((t) => t.id === v) ? v : 'system'
  } catch {
    return 'system'
  }
}

const systemDark = () => !window.matchMedia?.('(prefers-color-scheme: light)').matches

function apply(t: ThemeId) {
  const el = document.documentElement
  if (t === 'system') el.removeAttribute('data-theme')
  else el.setAttribute('data-theme', t)
  const def = THEMES.find((x) => x.id === t) ?? THEMES[systemDark() ? 0 : 1]!
  // Statuslinjen på iPhone og Android følger temaet
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', def.bg)
}

let current: ThemeId = read()
apply(current)

export function setTheme(t: ThemeId) {
  current = t
  apply(t)
  try {
    if (t === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, t)
  } catch {
    /* ingen lagring: temaet gælder kun nu */
  }
  listeners.forEach((l) => l(t))
}

export function useTheme() {
  const [theme, set] = useState<ThemeId>(current)
  useEffect(() => {
    listeners.add(set)
    return () => void listeners.delete(set)
  }, [])
  const def = THEMES.find((x) => x.id === theme)
  const isDark = def ? def.dark : systemDark()
  return { theme, isDark, setTheme, toggle: () => setTheme(isDark ? 'light' : 'dark') }
}

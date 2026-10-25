import { useEffect, useState } from 'react'

// Farvetemaer. "system" følger telefonens lys/mørk-indstilling med det klassiske røde tema.
export type ThemeId = 'system' | 'dark' | 'light' | 'bordeaux' | 'lime' | 'smaragd' | 'guld' | 'sand'

export const THEMES: { id: Exclude<ThemeId, 'system'>; name: string; dark: boolean; bg: string; accent: string }[] = [
  { id: 'dark', name: 'Rød nat', dark: true, bg: '#0a0909', accent: '#e5262b' },
  { id: 'light', name: 'Rød dag', dark: false, bg: '#f3f1f0', accent: '#d71f26' },
  { id: 'bordeaux', name: 'Bordeaux', dark: true, bg: '#13070b', accent: '#ff4d6d' },
  { id: 'lime', name: 'Grafit & lime', dark: true, bg: '#0b0c0a', accent: '#c6f432' },
  { id: 'smaragd', name: 'Smaragd', dark: true, bg: '#06110d', accent: '#2ee6a6' },
  { id: 'guld', name: 'Sort guld', dark: true, bg: '#0b0a08', accent: '#f2b84b' },
  { id: 'sand', name: 'Sand & orange', dark: false, bg: '#f2ece3', accent: '#e8590c' },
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

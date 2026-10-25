import { useEffect, useState } from 'react'

// Lyst/mørkt tema. "system" følger telefonens indstilling.
export type Theme = 'system' | 'light' | 'dark'
const KEY = 'martinpt.theme'

function read(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function apply(t: Theme) {
  if (t === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', t)
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(read)
  useEffect(() => {
    apply(theme)
    try {
      if (theme === 'system') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, theme)
    } catch {
      /* ingen lagring: temaet gælder kun nu */
    }
  }, [theme])
  const isDark = theme === 'dark' || (theme === 'system' && !window.matchMedia?.('(prefers-color-scheme: light)').matches)
  return { theme, isDark, toggle: () => setTheme(isDark ? 'light' : 'dark') }
}

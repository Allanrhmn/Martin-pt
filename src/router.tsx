import React, { createContext, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

// Router med rigtige adresser (fx /admin/kunder/123), så frem/tilbage i browseren
// og swipe-tilbage på iPhone virker. Sideskift glider blødt over via View Transitions.

interface RouterValue {
  path: string
  parts: string[]
  nav: (path: string) => void
}

const Ctx = createContext<RouterValue>({ path: '', parts: [], nav: () => {} })
const current = () => decodeURIComponent(window.location.pathname.replace(/^\/+|\/+$/g, ''))
const scrolls = new Map<string, number>()

function transition(update: () => void) {
  type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> }
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT }
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!doc.startViewTransition || reduce) return update()
  // En afbrudt overgang (fx når tastaturet ændrer skærmen) er ikke en fejl
  const vt = doc.startViewTransition(() => flushSync(update))
  const ignore = () => {}
  vt.ready.catch(ignore)
  vt.finished.catch(ignore)
  vt.updateCallbackDone.catch(ignore)
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [path, setPath] = useState(current)
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    const onPop = () => {
      const next = current()
      transition(() => setPath(next))
      requestAnimationFrame(() => window.scrollTo({ top: scrolls.get(next) ?? 0 }))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const nav = (to: string) => {
    const clean = to.replace(/^\/+|\/+$/g, '')
    if (clean === path) return
    scrolls.set(path, window.scrollY)
    history.pushState(null, '', '/' + clean)
    transition(() => setPath(clean))
    window.scrollTo({ top: 0 })
  }
  return <Ctx.Provider value={{ path, parts: path.split('/').filter(Boolean), nav }}>{children}</Ctx.Provider>
}

export const useRouter = () => useContext(Ctx)

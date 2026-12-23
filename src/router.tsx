import React, { createContext, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

// Router med rigtige adresser (fx /admin/kunder/123), så frem/tilbage i browseren
// og swipe-tilbage på iPhone virker. Sideskift glider blødt over via View Transitions.

interface RouterValue {
  path: string
  parts: string[]
  /** `quiet`: skift uden overgang, fordi en swipe allerede har flyttet siden */
  nav: (path: string, quiet?: boolean) => void
  /** Tilbage til skærmen før denne. Faner inde på samme skærm springes over. */
  back: (quiet?: boolean) => void
  /** Den adresse, `back` fører til */
  backPath: () => string
}

const Ctx = createContext<RouterValue>({ path: '', parts: [], nav: () => {}, back: () => {}, backPath: () => '' })
const current = () => decodeURIComponent(window.location.pathname.replace(/^\/+|\/+$/g, ''))
const scrolls = new Map<string, number>()

// Sporet af sider i denne fane. Pladsen gemmes i history.state, så frem og tilbage i browseren passer.
const trail: string[] = []
const place = () => (history.state as { i?: number } | null)?.i ?? 0
/** En skærm er fx admin/kunder/123. Fanerne under den er samme skærm. */
const screen = (p: string) => p.split('/').slice(0, 3).join('/')
const stepsBack = (path: string) => {
  for (let i = place() - 1; i >= 0 && trail[i] !== undefined; i--) if (screen(trail[i]!) !== screen(path)) return place() - i
  return 0
}
const parent = (path: string) => {
  const p = path.split('/')
  return p.length > 2 ? p.slice(0, 2).join('/') : p[0]!
}

/** Et stillbillede af en side, vi har forladt. Vises under siden, når man swiper tilbage. */
export interface Snapshot { node: HTMLElement; top: number }
const snapshots = new Map<string, Snapshot>()
export const snapshotOf = (path: string) => snapshots.get(path)
function takeSnapshot(path: string) {
  if (!window.matchMedia('(max-width: 860px)').matches) return
  const main = document.querySelector<HTMLElement>('.shell .main')
  if (!main) return
  const node = main.cloneNode(true) as HTMLElement
  node.removeAttribute('style')
  node.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'))
  snapshots.delete(path)
  snapshots.set(path, { node, top: main.getBoundingClientRect().top })
  if (snapshots.size > 6) snapshots.delete(snapshots.keys().next().value!)
}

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

let quietPop = false

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [path, setPath] = useState(current)
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    trail[place()] = current()
    const onPop = () => {
      const next = current()
      const top = scrolls.get(next) ?? 0
      trail[place()] = next
      if (quietPop) {
        quietPop = false
        flushSync(() => setPath(next))
        window.scrollTo({ top, behavior: 'instant' })
        return
      }
      transition(() => setPath(next))
      requestAnimationFrame(() => window.scrollTo({ top }))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const nav = (to: string, quiet = false) => {
    const clean = to.replace(/^\/+|\/+$/g, '')
    if (clean === path) return
    scrolls.set(path, window.scrollY)
    takeSnapshot(path)
    const i = place() + 1
    history.pushState({ i }, '', '/' + clean)
    trail.length = i
    trail[i] = clean
    if (quiet) flushSync(() => setPath(clean))
    else transition(() => setPath(clean))
    window.scrollTo({ top: 0, behavior: quiet ? 'instant' : 'auto' })
  }
  const back = (quiet = false) => {
    const n = stepsBack(path)
    if (!n) return nav(parent(path), quiet)
    quietPop = quiet
    history.go(-n)
  }
  const backPath = () => {
    const n = stepsBack(path)
    return n ? trail[place() - n]! : parent(path)
  }
  return <Ctx.Provider value={{ path, parts: path.split('/').filter(Boolean), nav, back, backPath }}>{children}</Ctx.Provider>
}

export const useRouter = () => useContext(Ctx)

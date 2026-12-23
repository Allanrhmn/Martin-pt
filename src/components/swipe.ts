import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { snapshotOf } from '../router'

/**
 * Vandret swipe på telefon.
 * - På en fane: til nabofanen. Til højre på den første fane trækker sidemenuen ind.
 * - På en underside: til højre går tilbage, hvor som helst på skærmen.
 */
export interface SwipeOptions {
  mode: 'tabs' | 'back' | 'off'
  tab: number
  tabs: number
  sideOpen: boolean
  onTab: (i: number) => void
  onBack: () => void
  onSide: (open: boolean) => void
  backPath: () => string
}

const EDGE = 24 // Skærmens kant tilhører browserens egen swipe
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const NOT_HERE = 'input, textarea, select, [contenteditable], .msg-row, [data-no-swipe]'

/** Kan noget mellem fingeren og siden selv rulle vandret? */
function scrollsSideways(from: Element, to: Element) {
  for (let el: Element | null = from; el && el !== to; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true
  }
  return false
}

export function useSwipe(shell: RefObject<HTMLElement>, main: RefObject<HTMLElement>, side: RefObject<HTMLElement>, under: RefObject<HTMLElement>, path: string, options: SwipeOptions) {
  const opt = useRef(options)
  opt.current = options
  const arrived = useRef(false)

  // Siden er skiftet: ryd op efter swipen. Kom den fra en swipe, skal indholdet ikke glide ind en gang til.
  useLayoutEffect(() => {
    const m = main.current
    if (!m) return
    m.getAnimations().forEach((a) => a.cancel())
    m.classList.remove('lifted')
    m.classList.toggle('still', arrived.current)
    under.current?.replaceChildren()
    arrived.current = false
  }, [path])

  useEffect(() => {
    const root = shell.current
    const page = main.current
    const drawer = side.current
    if (!root || !page || !drawer) return
    let start: { id: number; x: number; y: number; t: number; kind: 'page' | 'side' } | null = null
    let act: 'tab' | 'back' | 'side' | 'inner' | null = null
    let dx = 0
    let busy = false
    let swipedAt = 0
    // Felter, brugeren har skrevet i. Er der en halv tekst, må en swipe ikke smide den væk.
    const touched = new Set<HTMLInputElement | HTMLTextAreaElement>()
    const halfWritten = () => [...touched].some((el) => el.isConnected && el.value.trim() !== '' && !el.closest('.search'))
    // En åben samtale på telefon har sin egen vej tilbage til listen
    const innerBack = () => page.querySelector<HTMLElement>('.show-chat .chat-back')
    const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const paint = () => {
      const w = window.innerWidth
      if (act === 'side') {
        const width = drawer.offsetWidth
        root.style.setProperty('--side', String(Math.min(1, Math.max(0, (opt.current.sideOpen ? 1 : 0) + dx / width))))
      } else if (act === 'back') {
        const x = Math.max(0, dx)
        page.style.transform = `translateX(${x}px)`
        under.current?.style.setProperty('--p', String(Math.min(1, x / w)))
      } else if (act === 'inner') {
        page.style.transform = `translateX(${Math.max(0, dx) * 0.5}px)`
        page.style.opacity = String(1 - Math.min(0.5, Math.max(0, dx) / w))
      } else if (act === 'tab') {
        const { tab, tabs } = opt.current
        const end = (dx < 0 && tab === tabs - 1) || (dx > 0 && tab === 0)
        page.style.transform = `translateX(${dx * (end ? 0.12 : 0.5)}px)`
        page.style.opacity = String(end ? 1 : 1 - Math.min(0.5, Math.abs(dx) / w))
        root.style.setProperty('--slip', String(end ? 0 : Math.max(-1, Math.min(1, -dx / w))))
      }
    }
    const clear = () => {
      root.classList.remove('swiping')
      root.style.removeProperty('--side')
      root.style.removeProperty('--slip')
    }
    const lift = () => {
      const snap = snapshotOf(opt.current.backPath())
      page.classList.add('lifted')
      if (!snap || !under.current) return
      snap.node.style.top = `${snap.top}px`
      under.current.replaceChildren(snap.node)
    }
    const slide = (to: Keyframe, ms: number) => {
      const from = { transform: page.style.transform || 'none', opacity: page.style.opacity || '1' }
      page.style.transform = ''
      page.style.opacity = ''
      return page.animate([from, to], { duration: calm() ? 0 : ms, easing: EASE, fill: 'forwards' }).finished.catch(() => {})
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isPrimary || busy || !window.matchMedia('(max-width: 860px)').matches) return
      const kind = drawer.contains(e.target as Node) ? 'side' : 'page'
      if (kind === 'page') {
        const el = e.target as Element
        if (opt.current.mode === 'off' || e.clientX < EDGE || e.clientX > window.innerWidth - EDGE) return
        if (el.closest(NOT_HERE) || scrollsSideways(el, page) || halfWritten()) return
      }
      start = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, kind }
      act = null
      dx = 0
    }
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return
      const x = e.clientX - start.x
      const y = e.clientY - start.y
      if (!act) {
        if (Math.abs(y) > 10 && Math.abs(y) >= Math.abs(x)) return void (start = null)
        if (Math.abs(x) < 10 || Math.abs(x) < Math.abs(y) * 1.4) return
        const { mode, tab } = opt.current
        if (start.kind === 'side') act = 'side'
        else if (mode === 'back') {
          if (x < 0) return void (start = null)
          act = 'back'
          lift()
        } else if (x > 0 && innerBack()) act = 'inner'
        else act = tab === 0 && x > 0 ? 'side' : 'tab'
        root.classList.add('swiping')
        start.x = e.clientX
      }
      dx = e.clientX - start.x
      paint()
    }
    const up = async (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return
      const s = start
      const did = act
      start = null
      act = null
      if (!did) return
      swipedAt = Date.now()
      const w = window.innerWidth
      const flick = Math.abs(dx) > 36 && Math.abs(dx) / Math.max(1, e.timeStamp - s.t) > 0.45
      const go = e.type !== 'pointercancel' && (flick || Math.abs(dx) > w * 0.36)
      const { tab, tabs, sideOpen } = opt.current
      if (did === 'side') {
        clear()
        if (go) opt.current.onSide(dx > 0)
        else opt.current.onSide(sideOpen)
        return
      }
      busy = true
      if (did === 'back') {
        const ok = go && dx > 0
        root.classList.remove('swiping')
        under.current?.style.setProperty('--p', ok ? '1' : '0')
        await slide({ transform: ok ? 'translateX(100%)' : 'none' }, ok ? 300 : 260)
        if (ok) {
          arrived.current = true
          opt.current.onBack()
        } else {
          page.getAnimations().forEach((a) => a.cancel())
          page.classList.remove('lifted')
          under.current?.replaceChildren()
        }
      } else {
        const next = tab + (dx < 0 ? 1 : -1)
        const inner = did === 'inner'
        const ok = go && (inner ? dx > 0 : next >= 0 && next < tabs)
        const dir = dx < 0 ? -1 : 1
        if (ok && !inner) root.style.setProperty('--slip', String(-dir))
        root.classList.remove('swiping')
        if (!ok) root.style.removeProperty('--slip')
        await slide(ok ? { transform: `translateX(${dir * 60}%)`, opacity: 0 } : { transform: 'none', opacity: 1 }, ok ? 170 : 260)
        if (ok) {
          swipedAt = 0
          if (inner) innerBack()?.click()
          else {
            arrived.current = true
            opt.current.onTab(next)
          }
          // Kapslens markering er allerede fremme, så den må ikke glide en gang til
          root.classList.add('swiping')
          root.style.removeProperty('--slip')
          requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('swiping')))
          page.getAnimations().forEach((a) => a.cancel())
          if (!calm()) page.animate([{ transform: `translateX(${-dir * 28}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: EASE })
        } else page.getAnimations().forEach((a) => a.cancel())
      }
      busy = false
    }
    // Slipper man en swipe oven på en knap, er det ikke et tryk
    const click = (e: MouseEvent) => {
      if (Date.now() - swipedAt > 350) return
      e.preventDefault()
      e.stopPropagation()
    }
    const input = (e: Event) => {
      const el = e.target
      if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/checkbox|radio|range|file/.test(el.type))) touched.add(el)
    }
    const areas = [page, drawer]
    areas.forEach((a) => {
      a.addEventListener('pointerdown', down)
      a.addEventListener('click', click, true)
    })
    page.addEventListener('input', input)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      areas.forEach((a) => {
        a.removeEventListener('pointerdown', down)
        a.removeEventListener('click', click, true)
      })
      page.removeEventListener('input', input)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])
}

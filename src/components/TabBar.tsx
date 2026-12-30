import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { NavItem } from './Shell'
import { Icon } from './icons'

/** Genvej, der vises, når man holder en fane inde */
export interface Shortcut {
  label: string
  icon: string
  run: () => void
}
/** Noget, man kan finde med søgningen i bundmenuen */
export interface SearchItem {
  label: string
  sub: string
  icon: string
  /** Vises i stedet for ikonet, fx kundens billede */
  avatar?: React.ReactNode
  run: () => void
}

const HOLD = 420

/** Bundmenuen på telefon: faner i en kapsel, der folder sig ud til en menu, og søgning ved tommelfingeren. */
export function TabBar({ items, current, onGo, search }: { items: NavItem[]; current: string; onGo: (path: string) => void; search: () => SearchItem[] }) {
  const [open, setOpen] = useState<'menu' | 'search' | null>(null)
  const [peek, setPeek] = useState<{ path: string; x: number } | null>(null)
  const nav = useRef<HTMLElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const searchBtn = useRef<HTMLButtonElement>(null)
  const hold = useRef(0)
  const held = useRef(false)
  const primary = items.filter((i) => i.primary)
  const rest = items.filter((i) => !i.primary)
  const restActive = rest.some((i) => i.path === current)
  const restCount = rest.reduce((n, i) => n + (i.count ?? 0), 0)
  const tab = open === 'menu' || restActive ? primary.length : primary.findIndex((i) => i.path === current)

  const close = () => {
    setPeek(null)
    setOpen(null)
  }
  useEffect(close, [current])
  useEffect(() => {
    if (!open && !peek) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      close()
      ;(open === 'search' ? searchBtn : menuBtn).current?.focus()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, peek])

  const show = (path: string, el: HTMLElement) => {
    if (!items.find((i) => i.path === path)?.shortcuts?.length) return
    const bar = nav.current!.getBoundingClientRect()
    const box = el.getBoundingClientRect()
    held.current = true
    navigator.vibrate?.(8)
    setOpen(null)
    setPeek({ path, x: Math.max(0, Math.min(box.left + box.width / 2 - bar.left - 142, bar.width - 284)) })
  }
  const pick = (run: () => void) => {
    close()
    run()
  }
  const shortcuts = items.find((i) => i.path === peek?.path)?.shortcuts ?? []

  return (
    <nav className="bottom-nav" aria-label="Menu" ref={nav} data-open={open ?? (peek ? 'peek' : undefined)}>
      {(open || peek) && <div className="nav-scrim" onClick={close} />}

      {peek && (
        <div className="tab-peek" role="menu" aria-label="Genveje" style={{ left: peek.x }}>
          {shortcuts.map((s, i) => (
            <button key={s.label} role="menuitem" data-shortcut={i} onClick={() => pick(s.run)}>
              <span>{s.label}</span>
              <Icon name={s.icon} size={20} />
            </button>
          ))}
        </div>
      )}

      <div className="tab-capsule">
        <div className="bar-menu" id="bar-menu">
          <div className="bar-menu-in">
            {rest.map((it) => (
              <button key={it.path} aria-current={current === it.path ? 'page' : undefined} onClick={() => pick(() => onGo(it.path))}>
                <Icon name={it.icon} size={22} />
                {it.label}
                {!!it.count && <span className="badge">{it.count}</span>}
              </button>
            ))}
          </div>
        </div>
        <div className="tab-row" style={{ ['--tabs' as string]: primary.length + 1, ['--tab' as string]: Math.max(tab, 0) }}>
          <span className="tab-thumb" hidden={tab < 0} />
          {primary.map((it) => (
            <button
              key={it.path}
              className="tab"
              data-icon={it.icon}
              aria-current={current === it.path ? 'page' : undefined}
              aria-label={it.label}
              onPointerDown={(e) => {
                held.current = false
                const el = e.currentTarget
                window.clearTimeout(hold.current)
                if (e.button === 0) hold.current = window.setTimeout(() => show(it.path, el), HOLD)
              }}
              onPointerUp={(e) => {
                window.clearTimeout(hold.current)
                if (!held.current) return
                // Man kan også glide op på en genvej og slippe der
                const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-shortcut]')
                if (over) pick(shortcuts[Number(over.dataset.shortcut)]!.run)
              }}
              onPointerCancel={() => window.clearTimeout(hold.current)}
              onPointerLeave={() => window.clearTimeout(hold.current)}
              onContextMenu={(e) => {
                e.preventDefault()
                if (!held.current) show(it.path, e.currentTarget)
              }}
              onClick={() => {
                if (held.current) return void (held.current = false)
                close()
                if (it.path === current) window.scrollTo({ top: 0, behavior: 'smooth' })
                onGo(it.path)
              }}
            >
              <Icon name={it.icon} size={24} />
              <span className="tab-label">{it.label}</span>
              {!!it.count && <span className="badge">{it.count}</span>}
            </button>
          ))}
          <button
            className="tab tab-menu"
            ref={menuBtn}
            aria-label={open === 'menu' ? 'Luk menuen' : 'Flere sider'}
            aria-expanded={open === 'menu'}
            aria-controls="bar-menu"
            aria-current={restActive ? 'page' : undefined}
            onClick={() => (setPeek(null), setOpen(open === 'menu' ? null : 'menu'))}
          >
            <Icon name="dots" size={24} />
            <span className="tab-label">Mere</span>
            {!!restCount && open !== 'menu' && <span className="badge">{restCount}</span>}
          </button>
        </div>
      </div>

      <button
        className="tab-search"
        ref={searchBtn}
        aria-label="Søg"
        onClick={() => {
          // iPhone åbner kun tastaturet, hvis feltet får fokus i selve trykket
          flushSync(() => (setPeek(null), setOpen('search')))
          field.current?.focus()
        }}
      >
        <Icon name="search" size={24} />
      </button>

      {open === 'search' && <SearchSheet field={field} source={search} pages={items} onGo={onGo} onPick={pick} onClose={close} />}
    </nav>
  )
}

const plain = (s: string) => s.toLowerCase().trim()

function SearchSheet({ field, source, pages, onGo, onPick, onClose }: { field: React.RefObject<HTMLInputElement>; source: () => SearchItem[]; pages: NavItem[]; onGo: (path: string) => void; onPick: (run: () => void) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const all = useMemo((): SearchItem[] => [...pages.map((p) => ({ label: p.label, sub: 'Side', icon: p.icon, run: () => onGo(p.path) })), ...source()], [])
  // Løft feltet op over tastaturet
  useLayoutEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const place = () => {
      box.current?.style.setProperty('--kb', `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`)
      box.current?.style.setProperty('--room', `${vv.height}px`)
    }
    place()
    vv.addEventListener('resize', place)
    vv.addEventListener('scroll', place)
    return () => {
      vv.removeEventListener('resize', place)
      vv.removeEventListener('scroll', place)
    }
  }, [])
  const words = plain(q).split(/\s+/).filter(Boolean)
  const hits = words.length
    ? all
        .filter((i) => words.every((w) => plain(`${i.label} ${i.sub}`).includes(w)))
        .map((i) => ({ i, rank: plain(i.label).startsWith(plain(q)) ? 0 : plain(i.label).includes(plain(q)) ? 1 : 2 }))
        .sort((a, b) => a.rank - b.rank)
        .map((x) => x.i)
        .slice(0, 20)
    : []
  return (
    <div className="search-sheet" ref={box} role="dialog" aria-label="Søg">
      {words.length > 0 && (
        <div className="search-hits">
          {hits.map((h, n) => (
            <button key={n} onClick={() => onPick(h.run)}>
              {h.avatar ?? <Icon name={h.icon} size={20} />}
              <span>
                <b>{h.label}</b>
                <span className="small muted">{h.sub}</span>
              </span>
            </button>
          ))}
          {!hits.length && <p className="muted">Ingen resultater for “{q.trim()}”</p>}
        </div>
      )}
      <form
        className="search-line"
        onSubmit={(e) => {
          e.preventDefault()
          if (hits[0]) onPick(hits[0].run)
        }}
      >
        <Icon name="search" size={20} />
        <input ref={field} type="search" enterKeyHint="go" autoComplete="off" placeholder="Søg i appen" aria-label="Søg i appen" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Luk søgning">
          <Icon name="x" size={18} />
        </button>
      </form>
    </div>
  )
}

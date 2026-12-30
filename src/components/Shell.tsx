import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from '../router'
import { logout } from '../data/api'
import { useViewing } from '../data/store'
import type { Profile } from '../data/types'
import { ThemeButton } from './ThemePicker'
import { Avatar, Logo } from './ui'
import { Icon } from './icons'
import { TabBar, type SearchItem, type Shortcut } from './TabBar'
import { useSwipe } from './swipe'

export interface NavItem {
  path: string
  label: string
  icon: string
  count?: number
  /** Vises i bundmenuen på telefon. Resten ligger under "Mere". */
  primary?: boolean
  /** Genveje, når man holder fanen inde på telefon */
  shortcuts?: Shortcut[]
  /** Overskrift i sidemenuen, fx "Træning". Punkter med samme gruppe står samlet. */
  group?: string
}

/** Er siden scrollet forbi toppen? Bruges til topbjælken på telefon. */
function useScrolled(limit: number) {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const on = () => setPast(window.scrollY > limit)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [limit])
  return past
}

/**
 * Følger rulningen på telefon uden at tegne React om:
 * --c går fra 0 til 1, mens sidens titel skrumper op i topbjælken,
 * og data-mini gør bundmenuen lille, når man ruller ned, og stor igen, når man ruller op.
 */
function useBarScroll(shell: React.RefObject<HTMLElement>, from: number) {
  useLayoutEffect(() => {
    let last = window.scrollY
    let turn = last
    const on = () => {
      const el = shell.current
      if (!el) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      const y = Math.max(0, Math.min(window.scrollY, max))
      el.style.setProperty('--c', String(Math.max(0, Math.min(1, (y - from) / 48))))
      // Vendepunktet følger med, så små ryk ikke får menuen til at hoppe
      if ((y > last && turn > last) || (y < last && turn < last)) turn = last
      last = y
      if (y < 60 || turn - y > 24) el.removeAttribute('data-mini')
      else if (y - turn > 24) el.setAttribute('data-mini', '')
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [from])
}

/** `stage`: siden starter med et foto, der går helt op bag topbjælken og ind under sidemenuen.
 *  `noSwipe`: slår swipe fra på sider, hvor den kan smide ugemt arbejde væk */
export function Shell({ me, items, base, stage, search, noSwipe, children }: { me: Profile; items: NavItem[]; base: string; stage?: boolean; search: () => SearchItem[]; noSwipe?: boolean; children: React.ReactNode }) {
  const { path, parts, nav, back, backPath } = useRouter()
  // Sidemenuen på telefon. På computer står den altid fremme.
  const [side, setSide] = useState(false)
  const current = parts[1] ?? ''
  const go = (p: string) => {
    setSide(false)
    nav(`${base}/${p}`)
  }
  const viewing = useViewing()
  const out = () => {
    if (viewing) return nav(`admin/kunder/${viewing}`)
    logout()
    nav('')
  }
  // Appens stil (apple.css og client-app.css) skal også nå dialoger og beskeder, der ligger uden for skallen
  useLayoutEffect(() => {
    const names = me.role === 'client' ? ['app', 'client-app'] : ['app']
    document.body.classList.add(...names)
    return () => document.body.classList.remove(...names)
  }, [me.role])
  const scrolled = useScrolled(stage ? 480 : 44)
  const moved = useScrolled(44)
  // Er vinduet lavt, ruller punkterne i sidemenuen. Hold det valgte synligt.
  const sideNav = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = sideNav.current
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!nav || !el) return
    const top = el.offsetTop - nav.offsetTop
    if (top < nav.scrollTop + 12) nav.scrollTop = top - 12
    else if (top + el.offsetHeight > nav.scrollTop + nav.clientHeight - 12) nav.scrollTop = top + el.offsetHeight - nav.clientHeight + 12
  }, [current])
  const primary = items.filter((i) => i.primary)
  const tab = primary.findIndex((i) => i.path === current)
  const onTab = tab >= 0 && parts.length <= 2
  const title = items.find((i) => i.path === current)?.label

  const shell = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLElement>(null)
  const drawer = useRef<HTMLElement>(null)
  const under = useRef<HTMLDivElement>(null)
  useSwipe(shell, main, drawer, under, path, {
    mode: noSwipe ? 'off' : onTab ? 'tabs' : 'back',
    tab,
    tabs: primary.length,
    sideOpen: side,
    onTab: (i) => nav(`${base}/${primary[i]!.path}`, true),
    onBack: () => back(true),
    onSide: setSide,
    backPath,
  })
  useBarScroll(shell, stage ? 430 : 4)
  useEffect(() => {
    if (!side) return
    drawer.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setSide(false)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [side])

  return (
    <div className={`shell role-${me.role}`} ref={shell} data-side={side ? 'open' : undefined}>
      <div className="side-scrim" onClick={() => setSide(false)} />
      <aside className="side" ref={drawer} tabIndex={-1}>
        <button className="brand" onClick={() => go('')}>
          <Logo />
        </button>
        <nav aria-label="Menu" ref={sideNav}>
          {items.map((it, i) => (
            <React.Fragment key={it.path}>
              {it.group && it.group !== items[i - 1]?.group && <span className="nav-group">{it.group}</span>}
              <button className="navitem" aria-current={current === it.path ? 'page' : undefined} onClick={() => go(it.path)}>
                <Icon name={it.icon} />
                {it.label}
                {!!it.count && <span className="badge">{it.count}</span>}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <div className="side-foot">
          <div className="row" style={{ gap: 10 }}>
            <button type="button" className="me" aria-label={`Din profil, ${me.name}`} onClick={() => go(me.role === 'trainer' ? 'profil' : 'kontakt')}>
              <Avatar name={me.name} photo={me.photo} />
              <span className="grow">
                <b className="small" style={{ display: 'block' }}>{me.name}</b>
                <span className="small muted">{me.role === 'trainer' ? 'Træner' : 'Kunde'}</span>
              </span>
            </button>
            <ThemeButton className="icon-btn sm" />
          </div>
          <button className="btn outline sm" aria-label={viewing ? 'Tilbage til admin' : 'Log ud'} title={viewing ? 'Tilbage til admin' : 'Log ud'} onClick={out}>
            <Icon name={viewing ? 'chevron-left' : 'logout'} size={16} />
            {viewing ? 'Tilbage til admin' : 'Log ud'}
          </button>
        </div>
      </aside>

      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className={`mobile-top${stage && !scrolled ? ` over-photo${moved ? ' moved' : ''}` : ''}${scrolled && title ? ' scrolled' : ''}`}>
          {onTab ? (
            <button className="icon-btn" onClick={() => setSide(true)} aria-label="Åbn sidemenuen" aria-expanded={side}>
              <Avatar name={me.name} photo={me.photo} />
            </button>
          ) : (
            <button className="icon-btn" onClick={() => back()} aria-label="Tilbage">
              <Icon name="chevron-left" size={24} />
            </button>
          )}
          <button className="brand" onClick={() => go('')}>
            <Logo />
          </button>
          {title && <span className="bar-title" aria-hidden="true">{title}</span>}
          <ThemeButton />
        </header>
        <div className="under" ref={under} aria-hidden="true" />
        <main className="main" ref={main}>{children}</main>
      </div>

      <TabBar items={items} current={current} onGo={go} search={search} />
    </div>
  )
}

export function PageHead({ title, sub, actions, back }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode; back?: { label: string; onClick: () => void } }) {
  return (
    <>
      {back && (
        <button className="btn quiet sm back" onClick={back.onClick}>
          <Icon name="chevron-left" size={18} />
          {back.label}
        </button>
      )}
      <div className="page-head">
        <div style={{ minWidth: 0 }}>
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
        {actions && <div className="row">{actions}</div>}
      </div>
    </>
  )
}

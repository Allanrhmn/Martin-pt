import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from '../router'
import { logout } from '../data/api'
import type { Profile } from '../data/types'
import { ThemeButton, ThemeGrid } from './ThemePicker'
import { Avatar, Logo, Modal } from './ui'
import { Icon } from './icons'

export interface NavItem {
  path: string
  label: string
  icon: string
  count?: number
  /** Vises i bundmenuen på telefon. Resten ligger under "Mere". */
  primary?: boolean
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

/** `stage`: siden starter med et foto, der går helt op bag topbjælken og ind under sidemenuen */
export function Shell({ me, items, base, stage, children }: { me: Profile; items: NavItem[]; base: string; stage?: boolean; children: React.ReactNode }) {
  const { parts, nav } = useRouter()
  const [more, setMore] = useState(false)
  const current = parts[1] ?? ''
  const go = (p: string) => {
    setMore(false)
    nav(`${base}/${p}`)
  }
  const out = () => {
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
  const rest = items.filter((i) => !i.primary)
  const restActive = rest.some((i) => i.path === current)
  const restCount = rest.reduce((n, i) => n + (i.count ?? 0), 0)
  const tab = primary.findIndex((i) => i.path === current)
  const title = items.find((i) => i.path === current)?.label

  return (
    <div className={`shell role-${me.role}`}>
      <aside className="side">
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
            <Avatar name={me.name} photo={me.photo} />
            <div className="grow">
              <b className="small" style={{ display: 'block' }}>{me.name}</b>
              <span className="small muted">{me.role === 'trainer' ? 'Træner' : 'Kunde'}</span>
            </div>
            <ThemeButton className="icon-btn sm" />
          </div>
          <button className="btn outline sm" aria-label="Log ud" title="Log ud" onClick={out}>
            <Icon name="logout" size={16} />
            Log ud
          </button>
        </div>
      </aside>

      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className={`mobile-top${stage && !scrolled ? ` over-photo${moved ? ' moved' : ''}` : ''}${scrolled && title ? ' scrolled' : ''}`}>
          <button className="brand" onClick={() => go('')}>
            <Logo />
          </button>
          {title && <span className="bar-title" aria-hidden="true">{title}</span>}
          <div className="row" style={{ gap: 8 }}>
            <ThemeButton />
            <button className="icon-btn" onClick={() => setMore(true)} aria-label="Profil og flere sider">
              <Avatar name={me.name} photo={me.photo} />
            </button>
          </div>
        </header>
        <main className="main">{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Menu">
        <div className="tab-capsule" style={{ ['--tabs' as string]: primary.length, ['--tab' as string]: Math.max(tab, 0) }}>
          <span className="tab-thumb" hidden={tab < 0} />
          {primary.map((it) => (
            <button key={it.path} aria-current={current === it.path ? 'page' : undefined} onClick={() => go(it.path)}>
              <Icon name={it.icon} size={24} />
              {it.label}
              {!!it.count && <span className="badge">{it.count}</span>}
            </button>
          ))}
        </div>
        <button className="tab-more" aria-current={restActive ? 'page' : undefined} onClick={() => setMore(true)} aria-haspopup="dialog">
          <Icon name="more" size={24} />
          Mere
          {!!restCount && <span className="badge">{restCount}</span>}
        </button>
      </nav>

      {more && (
        <Modal title="Mere" onClose={() => setMore(false)}>
          <div className="row" style={{ gap: 12 }}>
            <Avatar name={me.name} photo={me.photo} />
            <div className="grow">
              <b style={{ display: 'block' }}>{me.name}</b>
              <span className="small muted">{me.email}</span>
            </div>
          </div>
          <div className="menu-grid">
            {rest.map((it) => (
              <button key={it.path} aria-current={current === it.path ? 'page' : undefined} onClick={() => go(it.path)}>
                <Icon name={it.icon} />
                {it.label}
                {!!it.count && <span className="badge" style={{ marginLeft: 'auto' }}>{it.count}</span>}
              </button>
            ))}
          </div>
          <h4 className="small muted" style={{ margin: '4px 0 0' }}>Farvetema</h4>
          <ThemeGrid />
          <button className="btn ghost block" onClick={out}>
            <Icon name="logout" size={18} />
            Log ud
          </button>
        </Modal>
      )}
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

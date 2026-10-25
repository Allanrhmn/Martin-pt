import React, { useState } from 'react'
import { useRouter } from '../router'
import { logout } from '../data/api'
import type { Profile } from '../data/types'
import { site } from '../config'
import { useTheme } from '../lib/theme'
import { Avatar, BrandMark, Modal } from './ui'
import { Icon } from './icons'

export interface NavItem {
  path: string
  label: string
  icon: string
  count?: number
  /** Vises i bundmenuen på telefon. Resten ligger under "Mere". */
  primary?: boolean
}

export function Shell({ me, items, base, children }: { me: Profile; items: NavItem[]; base: string; children: React.ReactNode }) {
  const { parts, nav } = useRouter()
  const { isDark, toggle } = useTheme()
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
  const primary = items.filter((i) => i.primary)
  const rest = items.filter((i) => !i.primary)
  const restActive = rest.some((i) => i.path === current)
  const restCount = rest.reduce((n, i) => n + (i.count ?? 0), 0)

  return (
    <div className="shell">
      <aside className="side">
        <button className="brand" onClick={() => go('')}>
          <BrandMark />
          {site.businessName}
        </button>
        <nav aria-label="Menu">
          {items.map((it) => (
            <button key={it.path} className="navitem" aria-current={current === it.path ? 'page' : undefined} onClick={() => go(it.path)}>
              <Icon name={it.icon} />
              {it.label}
              {!!it.count && <span className="badge">{it.count}</span>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="row" style={{ gap: 10 }}>
            <Avatar name={me.name} photo={me.photo} />
            <div className="grow">
              <b className="small" style={{ display: 'block' }}>{me.name}</b>
              <span className="small muted">{me.role === 'trainer' ? 'Træner' : 'Kunde'}</span>
            </div>
            <button className="icon-btn sm" onClick={toggle} aria-label={isDark ? 'Skift til lyst tema' : 'Skift til mørkt tema'}>
              <Icon name={isDark ? 'sun' : 'moon'} size={18} />
            </button>
          </div>
          <button className="btn outline sm" onClick={out}>
            <Icon name="logout" size={16} />
            Log ud
          </button>
        </div>
      </aside>

      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className="mobile-top">
          <button className="brand" onClick={() => go('')}>
            <BrandMark />
            {site.businessName}
          </button>
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" onClick={toggle} aria-label={isDark ? 'Skift til lyst tema' : 'Skift til mørkt tema'}>
              <Icon name={isDark ? 'sun' : 'moon'} />
            </button>
            <button className="icon-btn" onClick={() => setMore(true)} aria-label="Profil og flere sider">
              <Avatar name={me.name} photo={me.photo} />
            </button>
          </div>
        </header>
        <main className="main">{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Menu">
        {primary.map((it) => (
          <button key={it.path} aria-current={current === it.path ? 'page' : undefined} onClick={() => go(it.path)}>
            <Icon name={it.icon} size={22} />
            {it.label}
            {!!it.count && <span className="badge">{it.count}</span>}
          </button>
        ))}
        <button aria-current={restActive ? 'page' : undefined} onClick={() => setMore(true)} aria-haspopup="dialog">
          <Icon name="more" size={22} />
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
            <button onClick={toggle}>
              <Icon name={isDark ? 'sun' : 'moon'} />
              {isDark ? 'Lyst tema' : 'Mørkt tema'}
            </button>
          </div>
          <button className="btn danger block" onClick={out}>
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

// Notifikationer som bannere i iPhone-stil: et glaskort glider ned fra toppen
// med afsender, billede og et uddrag af beskeden. Tryk åbner, stryg op lukker,
// og det forsvinder af sig selv efter nogle sekunder.
import React, { useEffect, useRef, useState } from 'react'
import { useDb, useSession, type AppNotice } from '../data/store'
import { useRouter } from '../router'
import { site } from '../config'
import { relative } from '../lib/util'
import { Avatar } from './ui'

interface Item {
  id: string
  name: string
  photo?: string
  title: string
  text: string
  to: string
  leaving?: boolean
}

const SHOW_MS = 6000
const MAX = 3

export function Banners() {
  const db = useDb()
  const me = useSession()
  const { path, nav } = useRouter()
  const [items, setItems] = useState<Item[]>([])
  // Lytteren skal altid se den nyeste tilstand uden at blive sat op igen
  const ctx = useRef({ db, me, path })
  ctx.current = { db, me, path }

  useEffect(() => {
    const on = (e: Event) => {
      const item = toItem((e as CustomEvent<AppNotice>).detail, ctx.current)
      if (item) setItems((list) => [item, ...list.filter((x) => x.id !== item.id)].slice(0, MAX))
    }
    window.addEventListener('app-notice', on)
    return () => window.removeEventListener('app-notice', on)
  }, [])

  // Åbner man selv samtalen, er banneret overflødigt
  useEffect(() => {
    setItems((list) => (list.some((x) => x.to === path) ? list.filter((x) => x.to !== path) : list))
  }, [path])

  const close = (id: string) => {
    setItems((list) => list.map((x) => (x.id === id ? { ...x, leaving: true } : x)))
    window.setTimeout(() => setItems((list) => list.filter((x) => x.id !== id)), 260)
  }

  if (!me) return null
  return (
    <div className="banners" role="region" aria-label="Notifikationer" aria-live="polite">
      {items.map((it, i) => (
        <Banner
          key={it.id}
          item={it}
          depth={i}
          onOpen={() => {
            close(it.id)
            nav(it.to)
          }}
          onClose={() => close(it.id)}
        />
      ))}
    </div>
  )
}

function Banner({ item, depth, onOpen, onClose }: { item: Item; depth: number; onOpen: () => void; onClose: () => void }) {
  const [dy, setDy] = useState(0)
  const [held, setHeld] = useState(false)
  const start = useRef<{ y: number; x: number } | null>(null)
  const moved = useRef(false)

  // Forsvinder af sig selv, men ikke mens man holder fingeren eller musen på det
  useEffect(() => {
    if (held || depth > 0 || item.leaving) return
    const t = window.setTimeout(onClose, SHOW_MS)
    return () => window.clearTimeout(t)
  }, [held, depth, item.leaving])

  const end = () => {
    const d = dy
    start.current = null
    setHeld(false)
    setDy(0)
    if (d < -28) onClose()
  }

  return (
    <button
      type="button"
      className={`banner${item.leaving ? ' out' : ''}${start.current ? ' dragging' : ''}`}
      style={{
        ['--depth' as string]: depth,
        ['--dy' as string]: `${dy}px`,
        zIndex: MAX - depth,
      }}
      tabIndex={depth ? -1 : 0}
      aria-hidden={depth ? true : undefined}
      onPointerDown={(e) => {
        if (depth) return
        start.current = { y: e.clientY, x: e.clientX }
        moved.current = false
        setHeld(true)
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!start.current) return
        const d = e.clientY - start.current.y
        if (Math.abs(d) > 6 || Math.abs(e.clientX - start.current.x) > 6) moved.current = true
        // Opad følger fingeren, nedad gør det lidt modstand som på iPhone
        setDy(d < 0 ? d : Math.sqrt(d) * 2)
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => !start.current && setHeld(false)}
      onClick={() => {
        if (moved.current) return
        onOpen()
      }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <Avatar name={item.name} photo={item.photo} size={40} />
      <span className="banner-body">
        <span className="banner-head">
          <b>{item.title}</b>
          <time>nu</time>
        </span>
        <span className="banner-text">{item.text}</span>
      </span>
    </button>
  )
}

function toItem(n: AppNotice, { db, me, path }: { db: ReturnType<typeof useDb>; me: ReturnType<typeof useSession>; path: string }): Item | null {
  if (!me) return null
  const trainer = me.role === 'trainer'
  const clientId = n.kind === 'message' ? n.message.clientId : n.booking.clientId
  const client = db.profiles.find((p) => p.id === clientId)
  // Træneren ser kundens navn og billede; kunden ser Martin
  const name = trainer ? client?.name ?? 'Kunde' : site.trainerName
  const photo = trainer ? client?.photo : db.trainer.photo || undefined

  if (n.kind === 'message') {
    const to = trainer ? `admin/kunder/${clientId}/beskeder` : 'kunde/beskeder'
    // Står man allerede i samtalen, ses beskeden dér
    if (path === to || (trainer && path === 'admin/beskeder')) return null
    if (document.visibilityState === 'hidden') return null
    const m = n.message
    return { id: m.id, name, photo, title: name, text: m.text?.trim() || (m.image ? 'Sendte et billede' : 'Ny besked'), to }
  }

  const b = n.booking
  const what = b.kind === 'Opstartsmøde' ? 'et opstartsmøde' : b.kind === 'Videokald' ? 'et videokald' : b.kind === 'Træning' ? 'en træning' : 'en opfølgning'
  const when = relative(b.start)
  const verb = n.kind === 'booking' ? 'booket' : 'aflyst'
  const text = trainer ? `Har ${verb} ${what} ${when}` : `${site.trainerName} har ${verb} ${what} med dig ${when}`
  const to = trainer ? `admin/kunder/${clientId}/moder` : 'kunde/book'
  return { id: `${b.id}:${n.kind}`, name, photo, title: trainer ? name : n.kind === 'booking' ? 'Ny aftale' : 'Aftale aflyst', text, to }
}

import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { Db, Exercise, Goal, Message, NutritionPlan, Program, Role } from '../data/types'
import { announceVideoCall, exerciseMap, freeSlots, isCallMessage, joinVideoRoom, markRead, openCall, reactToMessage, sendMessage, shrinkImage, startVideoCall } from '../data/api'
import { supabaseReady } from '../lib/supabase'
import { site } from '../config'
import { createPortal } from 'react-dom'
import { useDb } from '../data/store'
import { bg, dayPhoto } from '../lib/images'
import { addDays, dateLong, dayLong, relative, startOfDay, time, duration } from '../lib/util'
import { estimatedMinutes } from '../lib/training'
import { Empty, LoadButton, MG, Modal, Spinner, fmtRest } from './ui'
import { Icon } from './icons'
import { dayTotals, fmt, hasItems, mealTotals, unitOf } from '../lib/nutrition'
import { ExerciseArt, ExerciseInfo, youTubeId } from './exercise'

// ---------- Chat ----------

/**
 * Knap til videokald. Kun træneren kan ringe op. Kunden ser først knappen, når træneren har startet et kald.
 * Opkaldet åbner inde i appen (Daily) med det login, man allerede har.
 * Er videokald i appen ikke sat op endnu, bruges trænerens faste videolink som før.
 */
export function VideoCallButton({ clientId, me, className = 'btn ghost sm', label = 'Videokald' }: { clientId: string; me: Role; className?: string; label?: string }) {
  const db = useDb()
  const link = db.trainer.videoLink
  const [busy, setBusy] = useState(false)
  const [room, setRoom] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const inApp = supabaseReady && site.inAppVideo
  const call = openCall(db, clientId)
  if (!inApp && !link) return null
  if (me === 'client' && !call) return null
  const start = async () => {
    if (busy) return
    setErr('')
    const external = () => {
      if (me === 'trainer') startVideoCall(clientId)
      window.open(link, '_blank', 'noopener')
    }
    if (!inApp) return external()
    setBusy(true)
    const r = await joinVideoRoom(clientId)
    setBusy(false)
    if (r.ok) {
      setRoom(r.url)
      // Går træneren ind igen i et kald, der lige er startet, sendes der ikke en ny besked
      if (me === 'trainer' && !(call && Date.now() - Date.parse(call.createdAt) < 30 * 60 * 1000)) announceVideoCall(clientId)
    } else if (r.notConfigured && link) external()
    else setErr(r.error)
  }
  return (
    <>
      <LoadButton type="button" className={className} onClick={start} loading={busy} loadingText="Forbinder" title={err || undefined}>
        <Icon name="video" size={18} />
        {label}
      </LoadButton>
      {err && <span className="small" role="alert" style={{ color: 'var(--warn)' }}>{err}</span>}
      {room && <VideoCallWindow url={room} onClose={() => setRoom(null)} />}
    </>
  )
}

/** Videokaldet i fuld skærm oven på appen */
function VideoCallWindow({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])
  return createPortal(
    <div className="call-window" role="dialog" aria-modal="true" aria-label="Videokald">
      <div className="call-bar">
        <b>Videokald</b>
        <button className="btn sm" onClick={onClose}>
          <Icon name="x" size={16} />
          Luk
        </button>
      </div>
      <iframe src={url} title="Videokald" allow="camera; microphone; fullscreen; display-capture; autoplay; speaker-selection" />
    </div>,
    document.body,
  )
}

/** Besked om et videokald vist som et lille mødekort */
function CallCard({ text, at, mine, open, clientId, me }: { text: string; at: string; mine: boolean; /** Kaldet er stadig i gang */ open: boolean; clientId: string; me: Role }) {
  const link = text.match(/https?:\/\/\S+/)?.[0]
  const who = text.split(' har startet')[0]
  return (
    <div className={`call-card ${mine ? 'me' : 'them'}`}>
      <span className="call-ico"><Icon name="video" size={20} /></span>
      <div className="grow">
        <b>{who} har startet et videokald</b>
        <time>{relative(at)}</time>
      </div>
      {!open ? null : link ? (
        <a className="btn sm" href={link} target="_blank" rel="noreferrer">
          Deltag i videokald
        </a>
      ) : (
        <VideoCallButton clientId={clientId} me={me} className="btn sm" label="Deltag i videokald" />
      )}
    </div>
  )
}

/** Gør links i beskeder klikbare */
function Linkify({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/\S+)/g)
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline', overflowWrap: 'anywhere' }}>
            {p}
          </a>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  )
}

export function ChatThread({ clientId, me, placeholder, title }: { clientId: string; me: Role; placeholder?: string; title?: React.ReactNode }) {
  const db = useDb()
  const msgs = db.messages.filter((m) => m.clientId === clientId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const call = openCall(db, clientId)
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const ta = useRef<HTMLTextAreaElement>(null)
  const first = useRef(true)
  useEffect(() => {
    markRead(clientId, me)
  }, [clientId, me, msgs.length])
  useEffect(() => {
    // Ruller kun ned, hvis man allerede er nederst, eller selv har skrevet. Ellers bliver man, hvor man læser.
    const el = box.current
    const last = msgs[msgs.length - 1]
    const nearBottom = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120
    if (first.current || nearBottom || last?.from === me) end.current?.scrollIntoView({ block: 'nearest' })
    first.current = false
  }, [msgs.length, clientId])
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [image, setImage] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [imgErr, setImgErr] = useState('')
  const [zoom, setZoom] = useState<string | null>(null)
  const [shrinking, setShrinking] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const byId = new Map(msgs.map((m) => [m.id, m]))
  const otherName = me === 'client' ? site.trainerName : (db.profiles.find((p) => p.id === clientId)?.name.split(' ')[0] ?? 'Kunden')
  const who = (r: Role) => (r === me ? 'Dig' : otherName)
  const canSend = !!text.trim() || !!image
  const send = () => {
    if (!canSend) return
    sendMessage(clientId, me, text.trim(), { replyTo, image })
    setText('')
    setReplyTo(null)
    setImage(null)
    if (ta.current) ta.current.style.height = ''
  }
  const pick = async (f: File | undefined) => {
    setImgErr('')
    if (!f) return
    if (!f.type.startsWith('image/')) return setImgErr('Vælg et billede.')
    setShrinking(true)
    try {
      setImage(await shrinkImage(f))
    } catch {
      setImgErr('Billedet kunne ikke læses. Prøv et andet.')
    }
    setShrinking(false)
  }
  const jump = (id: string) => {
    const el = document.getElementById(`msg-${id}`)
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el?.classList.add('flash')
    window.setTimeout(() => el?.classList.remove('flash'), 1200)
  }
  const replyTarget = replyTo ? byId.get(replyTo) : undefined
  return (
    <div className="chat-pane">
      <div className="chat-head">
        <div className="grow" style={{ minWidth: 0 }}>{title}</div>
        <VideoCallButton clientId={clientId} me={me} label={me === 'client' ? 'Deltag' : undefined} />
      </div>
      <div className="msgs" ref={box}>
        {msgs.length === 0 && <Empty>Ingen beskeder endnu. Skriv et spørgsmål, så svarer {me === 'client' ? site.trainerName : 'kunden'} her.</Empty>}
        {msgs.map((m) =>
          isCallMessage(m) ? (
            <CallCard key={m.id} text={m.text} at={m.createdAt} mine={m.from === me} open={m.id === call?.id} clientId={clientId} me={me} />
          ) : (
            <MessageRow
              key={m.id}
              m={m}
              me={me}
              quoted={m.replyTo ? byId.get(m.replyTo) : undefined}
              who={who}
              open={open === m.id}
              onToggle={() => setOpen(open === m.id ? null : m.id)}
              onReply={() => {
                setReplyTo(m.id)
                setOpen(null)
                ta.current?.focus()
              }}
              onReact={(e) => {
                reactToMessage(m.id, me, e)
                setOpen(null)
              }}
              onJump={jump}
              onZoom={setZoom}
            />
          ),
        )}
        <div ref={end} />
      </div>
      {zoom && (
        <Modal title="Billede" onClose={() => setZoom(null)}>
          <img src={zoom} alt="" style={{ width: '100%', borderRadius: 12, display: 'block' }} />
        </Modal>
      )}
      {(replyTarget || image || imgErr) && (
        <div className="compose-extra">
          {replyTarget && (
            <div className="reply-bar">
              <Icon name="reply" size={16} />
              <span className="grow" style={{ minWidth: 0 }}>
                <b>Svar til {who(replyTarget.from).toLowerCase() === 'dig' ? 'dig selv' : who(replyTarget.from)}</b>
                <span className="reply-text">{snippet(replyTarget)}</span>
              </span>
              <button type="button" className="icon-btn sm" aria-label="Fortryd svar" onClick={() => setReplyTo(null)}>
                <Icon name="x" size={16} />
              </button>
            </div>
          )}
          {image && (
            <div className="img-preview">
              <img src={image} alt="Billede, der sendes" />
              <button type="button" className="icon-btn sm" aria-label="Fjern billede" onClick={() => setImage(null)}>
                <Icon name="x" size={16} />
              </button>
            </div>
          )}
          {imgErr && <p className="small" role="alert" style={{ color: 'var(--warn)', margin: 0 }}>{imgErr}</p>}
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => (void pick(e.target.files?.[0]), (e.target.value = ''))} />
        <button type="button" className="icon-btn attach" aria-label="Vedhæft billede" aria-busy={shrinking || undefined} disabled={shrinking} onClick={() => file.current?.click()}>
          {shrinking ? <Spinner /> : <Icon name="image" />}
        </button>
        <textarea
          ref={ta}
          id={`chat-${clientId}`}
          value={text}
          rows={1}
          placeholder={placeholder ?? 'Skriv en besked'}
          onChange={(e) => {
            setText(e.target.value)
            const el = e.target
            el.style.height = 'auto'
            el.style.height = `${Math.min(el.scrollHeight, 160)}px`
          }}
          onKeyDown={(e) => {
            // Enter giver ny linje. Ctrl/Cmd + Enter sender.
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              send()
            }
          }}
        />
        <button className="icon-btn accent send" disabled={!canSend} aria-label="Send">
          <Icon name="arrow-up" />
        </button>
      </form>
    </div>
  )
}

const QUICK_EMOJI = ['👍', '❤️', '😂', '💪', '🔥', '👏']

function snippet(m: Message) {
  const t = m.text.replace(/\s+/g, ' ').trim()
  if (t) return t.length > 90 ? `${t.slice(0, 90)}…` : t
  return m.image ? 'Billede' : ''
}

/** Én besked med svar-citat, billede, reaktioner og en lille handlingsbjælke */
function MessageRow({
  m, me, quoted, who, open, onToggle, onReply, onReact, onJump, onZoom,
}: {
  m: Message
  me: Role
  quoted?: Message
  who: (r: Role) => string
  open: boolean
  onToggle: () => void
  onReply: () => void
  onReact: (emoji: string) => void
  onJump: (id: string) => void
  onZoom: (src: string) => void
}) {
  const mine = m.from === me
  const reacts = Object.entries(m.reactions ?? {}) as [Role, string][]
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) bar.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [open])

  // Swipe for at svare, som i Messenger: andres beskeder mod højre, egne mod venstre.
  // Kun med finger, og kun når bevægelsen er mest vandret.
  const SWIPE = 64
  const dir = mine ? -1 : 1
  const [dx, setDx] = useState(0)
  const drag = useRef<{ x: number; y: number; axis: 'x' | 'y' | null; id: number } | null>(null)
  const swiped = useRef(0)
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return
      drag.current = { x: e.clientX, y: e.clientY, axis: null, id: e.pointerId }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const mx = e.clientX - d.x
      const my = e.clientY - d.y
      if (!d.axis) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return
        d.axis = Math.abs(mx) > Math.abs(my) * 1.2 && mx * dir > 0 ? 'x' : 'y'
        if (d.axis === 'x') (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      }
      if (d.axis !== 'x') return
      const v = Math.max(0, mx * dir)
      // Bliver tungere efter grænsen, så det føles elastisk
      const next = v < SWIPE ? v : SWIPE + (v - SWIPE) * 0.25
      if (dx < SWIPE && next >= SWIPE) navigator.vibrate?.(10)
      setDx(next)
    },
    onPointerUp: () => {
      if (drag.current?.axis === 'x') swiped.current = Date.now()
      if (drag.current?.axis === 'x' && dx >= SWIPE) onReply()
      drag.current = null
      setDx(0)
    },
    onPointerCancel: () => {
      drag.current = null
      setDx(0)
    },
  }
  return (
    <div
      id={`msg-${m.id}`}
      className={`msg-row ${mine ? 'me' : 'them'}${open ? ' open' : ''}${dx ? ' swiping' : ''}`}
      style={{ '--dx': `${dx * dir}px`, '--swipe': Math.min(1, dx / SWIPE) } as React.CSSProperties}
      {...swipe}
    >
      <span className={`swipe-hint${dx >= SWIPE ? ' ready' : ''}`} aria-hidden="true">
        <Icon name="reply" size={18} />
      </span>
      <div className="msg-stack">
        <div
          className={`bubble ${mine ? 'me' : 'them'}${m.image && !m.text ? ' img-only' : ''}`}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a, button, img')) return
            if (Date.now() - swiped.current < 400) return
            onToggle()
          }}
        >
          {quoted && (
            <button type="button" className="quote" onClick={() => onJump(quoted.id)}>
              <b>{who(quoted.from)}</b>
              <span>{snippet(quoted)}</span>
            </button>
          )}
          {m.image && (
            <img className="msg-img" src={m.image} alt="Billede" loading="lazy" onClick={() => onZoom(m.image!)} />
          )}
          {m.text && <span className="msg-text"><Linkify text={m.text} /></span>}
          <time>{relative(m.createdAt)}</time>
        </div>
        {reacts.length > 0 && (
          <div className="reacts">
            {reacts.map(([r, e]) => (
              <button key={r} type="button" className={`react-chip${r === me ? ' mine' : ''}`} title={`${who(r)} reagerede`} onClick={() => r === me && onReact(e)}>
                {e}
              </button>
            ))}
          </div>
        )}
        {open && (
          <div
            className="msg-actions"
            role="toolbar"
            aria-label="Reager eller svar"
            ref={bar}
          >
            {QUICK_EMOJI.map((e) => (
              <button key={e} type="button" className={m.reactions?.[me] === e ? 'on' : ''} aria-label={`Reager med ${e}`} onClick={() => onReact(e)}>
                {e}
              </button>
            ))}
            <span className="sep" />
            <button type="button" className="act-reply" onClick={onReply}>
              <Icon name="reply" size={17} />
              Svar
            </button>
          </div>
        )}
      </div>
      <button type="button" className="msg-more" aria-label="Reager eller svar" aria-expanded={open} onClick={onToggle}>
        <Icon name="smile" size={18} />
      </button>
    </div>
  )
}

// ---------- Program (visning) ----------

/** `dayImage`: vælger dagens foto. Uden den vælges det ud fra dagens navn og plads i programmet. */
export function ProgramView({ program, db, action, dayImage }: { program: Program; db: Db; action?: (dayId: string) => React.ReactNode; dayImage?: () => string }) {
  const exs = exerciseMap(db)
  return (
    <div className="stack-lg">
      {(program.description || program.progression) && (
        <div className="stack" style={{ gap: 6 }}>
          {program.description && <p className="pre">{program.description}</p>}
          {program.progression && (
            <p className="small muted">
              <b>Progression:</b> {program.progression}
            </p>
          )}
        </div>
      )}
      {program.days.map((day, i) => {
        const photo = bg((dayImage ?? dayPhoto)(day.name, i))
        return (
          <section key={day.id} className="day-glass">
            <div className="dg-blur" style={photo} aria-hidden="true" />
            <div className="dg-photo" style={photo} aria-hidden="true" />
            <header className="dg-head">
              <div>
                <h3>{day.name}</h3>
                <p>
                  {day.items.length} {day.items.length === 1 ? 'øvelse' : 'øvelser'}, ca. {duration(estimatedMinutes(day))}
                </p>
              </div>
              {action?.(day.id)}
            </header>
            <ul className="dg-list">
              {day.items.map((it) => (
                <DayExercise key={it.id} item={it} ex={exs.get(it.exerciseId)} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** Én øvelse som glasflade oven på dagens foto */
function DayExercise({ item, ex }: { item: Program['days'][number]['items'][number]; ex?: Exercise }) {
  const [open, setOpen] = useState(false)
  const hasVideo = !!ex && !!(ex.videoFile || youTubeId(ex.videoUrl || ''))
  return (
    <li className="dg-item">
      {ex && <ExerciseArt ex={ex} size={60} />}
      <div className="dg-name">
        <b>{ex?.name ?? 'Slettet øvelse'}</b>
        {ex && <span>{ex.muscle && ex.muscle !== ex.group ? `${ex.group}, ${ex.muscle.toLowerCase()}` : ex.group}</span>}
      </div>
      <dl className="dg-facts">
        <div>
          <dt>Sæt × reps</dt>
          <dd>{item.sets} × {item.reps}</dd>
        </div>
        <div>
          <dt>Vægt</dt>
          <dd>{item.load || '–'}</dd>
        </div>
        <div>
          <dt>Pause</dt>
          <dd>{fmtRest(item.restSec)}</dd>
        </div>
      </dl>
      {ex && (
        <div className="dg-actions">
          <button type="button" className="btn sm photo-glass" onClick={() => setOpen(true)}>
            <Icon name={hasVideo ? 'video' : 'note'} size={16} />
            Se øvelsen
          </button>
          {!hasVideo && ex.videoUrl && (
            <a className="btn sm photo-glass" href={ex.videoUrl} target="_blank" rel="noreferrer">
              <Icon name="video" size={16} />
              Video
            </a>
          )}
        </div>
      )}
      {item.note && <p className="dg-note">{item.note}</p>}
      {open && ex && (
        <Modal title={ex.name} onClose={() => setOpen(false)} wide>
          <ExerciseInfo ex={ex} />
        </Modal>
      )}
    </li>
  )
}

export function ExerciseCell({ ex }: { ex?: Exercise; showNotes?: boolean }) {
  const [open, setOpen] = useState(false)
  if (!ex) return <span className="muted">Slettet øvelse</span>
  return (
    <div className="stack" style={{ gap: 3 }}>
      <b>{ex.name}</b>
      <span className="row" style={{ gap: 10 }}>
        <MG group={ex.group} />
        {ex.muscle && ex.muscle !== ex.group && <span className="small muted">{ex.muscle}</span>}
        {ex.videoFile || youTubeId(ex.videoUrl || '') ? (
          <button type="button" className="video-link" onClick={() => setOpen(true)}>
            <Icon name="video" size={16} />
            Video
          </button>
        ) : (
          ex.videoUrl && (
            <a className="video-link" href={ex.videoUrl} target="_blank" rel="noreferrer">
              <Icon name="video" size={16} />
              Video
            </a>
          )
        )}
        <button className="btn quiet sm" type="button" onClick={() => setOpen(true)}>
          <Icon name="note" size={15} />
          Se øvelsen
        </button>
      </span>
      {open && (
        <Modal title={ex.name} onClose={() => setOpen(false)} wide>
          <ExerciseInfo ex={ex} />
        </Modal>
      )}
    </div>
  )
}

// ---------- Kost (visning) ----------

export function NutritionView({ plan }: { plan: NutritionPlan }) {
  const macros = [
    ['Kalorier', plan.calories, 'kcal'],
    ['Protein', plan.protein, 'g'],
    ['Kulhydrat', plan.carbs, 'g'],
    ['Fedt', plan.fat, 'g'],
  ] as const
  const hasMacros = macros.some(([, v]) => v != null)
  return (
    <div className="stack-lg">
      {hasMacros && (
        <div className="panel">
          <p className="label" style={{ marginBottom: 10 }}>
            Dagligt mål
          </p>
          <div className="stat-line">
            {macros.map(([label, v, unit]) =>
              v != null ? (
                <div className="stat" key={label}>
                  <b>
                    {v.toLocaleString('da-DK')}
                    <span className="small muted" style={{ fontFamily: 'var(--body)', fontStretch: '100%', fontWeight: 500 }}> {unit}</span>
                  </b>
                  <span className="small muted">{label}</span>
                </div>
              ) : null,
            )}
          </div>
        </div>
      )}
      {plan.guidance && (
        <div className="stack" style={{ gap: 6 }}>
          <h3>Vejledning</h3>
          <p className="pre" style={{ maxWidth: '65ch' }}>{plan.guidance}</p>
        </div>
      )}
      {plan.meals.length > 0 && (
        <div className="panel tight">
          <div className="panel-head">
            <h3>Kostplan</h3>
            {hasItems(plan) && <span className="small muted">ca. {fmt(dayTotals(plan).kcal)} kcal, {fmt(dayTotals(plan).protein)} g protein</span>}
          </div>
          <ul className="list">
            {plan.meals.map((m) => {
              const t = mealTotals(m)
              const items = (m.items ?? []).filter((i) => i.food)
              return (
                <li key={m.id} className="meal-view">
                  <div className="row-between">
                    <b>
                      {m.time && <span className="mono muted" style={{ marginRight: 8 }}>{m.time}</span>}
                      {m.name}
                    </b>
                    {items.length > 0 && <span className="small muted">{fmt(t.kcal)} kcal, {fmt(t.protein)} g protein</span>}
                  </div>
                  {items.length > 0 && (
                    <ul className="food-list">
                      {items.map((i) => (
                        <li key={i.id}>
                          <span>{i.food}</span>
                          <span>{i.grams != null ? `${fmt(i.grams)} ${unitOf(i)}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.text && <p className="muted small" style={{ marginTop: 6 }}>{m.text}</p>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <p className="small muted">Opdateret {dateLong(plan.updatedAt)}</p>
    </div>
  )
}

// ---------- Mål ----------

export function GoalLine({ goal, right, progress }: { goal: Goal; right?: React.ReactNode; progress?: [number, number] }) {
  return (
    <div className="row-between goal-line">
      <div className="grow" style={{ minWidth: 0 }}>
        <b style={{ textDecoration: goal.done ? 'line-through' : undefined, color: goal.done ? 'var(--muted)' : undefined }}>{goal.title}</b>
        {(goal.target || goal.deadline) && (
          <p className="small muted">
            {goal.target && <span className="mono">{goal.target}</span>}
            {goal.target && goal.deadline && ', '}
            {goal.deadline && `senest ${dateLong(goal.deadline)}`}
          </p>
        )}
        {progress && progress[1] > 0 && (
          <div className="goal-progress">
            <span className="goal-bar"><i style={{ width: `${(progress[0] / progress[1]) * 100}%` }} /></span>
            <span className="small muted">{progress[0]} af {progress[1]} kortsigtede mål nået</span>
          </div>
        )}
      </div>
      <div className="row">
        {goal.done ? <span className="pill ok">Nået</span> : <span className="pill">I gang</span>}
        {right}
      </div>
    </div>
  )
}

/** Kortsigtet mål: et delmål under et langsigtet mål, eller et kortsigtet mål for sig selv */
export const isShortGoal = (g: Goal, ids?: Set<string>) => g.term === 'short' || (!!g.parentId && (!ids || ids.has(g.parentId)))

export const goalOrder = (a: Goal, b: Goal) =>
  Number(a.done) - Number(b.done) || (a.deadline || '9').localeCompare(b.deadline || '9') || a.createdAt.localeCompare(b.createdAt)

/** Langsigtede mål med deres delmål nedenunder */
export function GoalTree({ goals, actions }: { goals: Goal[]; actions?: (g: Goal, isRoot: boolean) => React.ReactNode }) {
  const ids = new Set(goals.map((g) => g.id))
  const free = goals.filter((g) => g.term === 'short' && (!g.parentId || !ids.has(g.parentId))).sort(goalOrder)
  const roots = goals.filter((g) => g.term !== 'short' && (!g.parentId || !ids.has(g.parentId))).sort(goalOrder)
  return (
    <div className="stack">
      {free.length > 0 && (
        <section className="panel tight goal-card">
          <div className="goal-root">
            <span className="small muted">Kortsigtede mål</span>
          </div>
          <ul className="list sub-goals">
            {free.map((k) => (
              <li key={k.id}>
                <GoalLine goal={k} right={actions?.(k, false)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {roots.map((r) => {
        const kids = goals.filter((g) => g.parentId === r.id).sort(goalOrder)
        return (
          <section key={r.id} className="panel tight goal-card">
            <div className="goal-root">
              <GoalLine goal={r} right={actions?.(r, true)} progress={[kids.filter((k) => k.done).length, kids.length]} />
            </div>
            {kids.length > 0 && (
              <ul className="list sub-goals">
                {kids.map((k) => (
                  <li key={k.id}>
                    <GoalLine goal={k} right={actions?.(k, false)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

// ---------- Tidsvælger ----------

export function SlotPicker(props: { from: Date; days: number; value: string | null; onChange: (iso: string) => void; highlightFrom?: Date; /** Vis kun så mange dage, til kunden beder om flere */ limit?: number }) {
  const db = useDb()
  const [all, setAll] = useState(!props.limit)
  const slots = useMemo(() => freeSlots(db, props.from, props.days), [db, props.from, props.days])
  const byDay = useMemo(() => {
    const m = new Map<number, Date[]>()
    for (const s of slots) {
      const k = startOfDay(s).getTime()
      m.set(k, [...(m.get(k) ?? []), s])
    }
    return [...m.entries()]
  }, [slots])
  if (!byDay.length) return <Empty>Ingen ledige tider lige nu.</Empty>
  return (
    <div className="days">
      {(all ? byDay : byDay.slice(0, props.limit)).map(([k, list]) => (
        <div className="day-slots" key={k}>
          <div>
            <b>{dayLong(new Date(k))}</b>
            {props.highlightFrom && k === startOfDay(props.highlightFrom).getTime() && <p className="small" style={{ color: 'var(--accent-text)' }}>Anbefalet</p>}
          </div>
          <div className="slots">
            {list.map((s) => (
              <button key={s.toISOString()} type="button" className="slot" aria-pressed={props.value === s.toISOString()} onClick={() => props.onChange(s.toISOString())}>
                {time(s)}
              </button>
            ))}
          </div>
        </div>
      ))}
      {!all && byDay.length > props.limit! && (
        <button type="button" className="btn ghost sm more-days" onClick={() => setAll(true)}>
          Vis flere dage
        </button>
      )}
    </div>
  )
}

export const weeksAhead = (db: Db) => db.settings.bookAheadWeeks * 7
export const plusDays = (n: number) => addDays(new Date(), n)

// ---------- Volumen pr. uge ----------

/** Søjlediagram over løftet vægt pr. uge, med samme skala for alle søjler */
export function VolumeChart({ weeks }: { weeks: { start: Date; kg: number; sets: number; sessions: number }[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.kg))
  const nice = Math.ceil(max / 1000) * 1000 || 1000
  const W = 560
  const H = 180
  const padL = 44
  const padB = 26
  const bw = (W - padL) / weeks.length
  const y = (v: number) => H - padB - (v / nice) * (H - padB - 10)
  const fmt = (v: number) => (v >= 1000 ? `${String(Math.round(v / 100) / 10).replace('.', ',')} t` : `${v} kg`)
  const weekNo = (d: Date) => {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    const day = t.getUTCDay() || 7
    t.setUTCDate(t.getUTCDate() + 4 - day)
    return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)
  }
  const total = weeks[weeks.length - 1]!.kg
  return (
    <figure className="vol-chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Løftet vægt pr. uge. Denne uge ${fmt(total)}.`}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={W} y1={y(nice * f)} y2={y(nice * f)} stroke="var(--line)" />
            <text x={padL - 6} y={y(nice * f) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
              {fmt(nice * f)}
            </text>
          </g>
        ))}
        {weeks.map((w, i) => {
          const x = padL + i * bw + bw * 0.18
          const h = H - padB - y(w.kg)
          const last = i === weeks.length - 1
          return (
            <g key={i}>
              <title>{`Uge ${weekNo(w.start)}: ${w.kg.toLocaleString('da-DK')} kg, ${w.sets} sæt, ${w.sessions} pas`}</title>
              <rect x={x} y={y(w.kg)} width={bw * 0.64} height={Math.max(0, h)} rx="5" fill={last ? 'var(--accent)' : 'var(--body-sec)'} />
              <text x={x + bw * 0.32} y={H - 8} textAnchor="middle" fontSize="11" fill={last ? 'var(--ink)' : 'var(--muted)'} fontWeight={last ? 700 : 400}>
                {`U${weekNo(w.start)}`}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="small muted">Kilo løftet pr. uge</figcaption>
    </figure>
  )
}

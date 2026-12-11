import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { Db, Exercise, Goal, NutritionPlan, Program, Role } from '../data/types'
import { announceVideoCall, exerciseMap, freeSlots, joinVideoRoom, markRead, sendMessage, startVideoCall } from '../data/api'
import { supabaseReady } from '../lib/supabase'
import { site } from '../config'
import { createPortal } from 'react-dom'
import { useDb } from '../data/store'
import { addDays, dateLong, dayLong, relative, startOfDay, time, duration } from '../lib/util'
import { estimatedMinutes } from '../lib/training'
import { Empty, MG, Modal, fmtRest } from './ui'
import { Icon } from './icons'
import { dayTotals, fmt, hasItems, mealTotals, unitOf } from '../lib/nutrition'
import { ExerciseArt, ExerciseInfo, youTubeId } from './exercise'

// ---------- Chat ----------

/**
 * Knap til videokald. Opkaldet åbner inde i appen (Daily) med det login, man allerede har.
 * Er videokald i appen ikke sat op endnu, bruges trænerens faste videolink som før.
 */
export function VideoCallButton({ clientId, me, className = 'btn ghost sm', label = 'Videokald' }: { clientId: string; me: Role; className?: string; label?: string }) {
  const db = useDb()
  const link = db.trainer.videoLink
  const [busy, setBusy] = useState(false)
  const [room, setRoom] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const inApp = supabaseReady && site.inAppVideo
  if (!inApp && !link) return null
  const start = async () => {
    if (busy) return
    setErr('')
    if (!inApp) {
      startVideoCall(clientId, me)
      window.open(link, '_blank', 'noopener')
      return
    }
    setBusy(true)
    const r = await joinVideoRoom(clientId)
    setBusy(false)
    if (r.ok) {
      setRoom(r.url)
      // Kun den, der ringer op, sender en besked. Den anden part deltager via samme knap.
      const last = getLastMessage(db, clientId)
      if (!(last && last.text.includes('har startet et videokald') && Date.now() - Date.parse(last.createdAt) < 30 * 60 * 1000)) announceVideoCall(clientId, me)
    } else if (r.notConfigured && link) {
      startVideoCall(clientId, me)
      window.open(link, '_blank', 'noopener')
    } else setErr(r.error)
  }
  return (
    <>
      <button type="button" className={className} onClick={start} disabled={busy} title={err || undefined}>
        <Icon name="video" size={18} />
        {busy ? 'Forbinder ...' : label}
      </button>
      {err && <span className="small" role="alert" style={{ color: 'var(--warn)' }}>{err}</span>}
      {room && <VideoCallWindow url={room} onClose={() => setRoom(null)} />}
    </>
  )
}

function getLastMessage(db: Db, clientId: string) {
  return db.messages.filter((m) => m.clientId === clientId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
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
function CallCard({ text, at, mine, clientId, me }: { text: string; at: string; mine: boolean; clientId: string; me: Role }) {
  const link = text.match(/https?:\/\/\S+/)?.[0]
  const who = text.split(' har startet')[0]
  return (
    <div className={`call-card ${mine ? 'me' : 'them'}`}>
      <span className="call-ico"><Icon name="video" size={20} /></span>
      <div className="grow">
        <b>{who} har startet et videokald</b>
        <time>{relative(at)}</time>
      </div>
      {link ? (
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
  const send = () => {
    if (!text.trim()) return
    sendMessage(clientId, me, text.trim())
    setText('')
    if (ta.current) ta.current.style.height = ''
  }
  return (
    <div className="chat-pane">
      <div className="chat-head">
        <div className="grow" style={{ minWidth: 0 }}>{title}</div>
        <VideoCallButton clientId={clientId} me={me} />
      </div>
      <div className="msgs" ref={box}>
        {msgs.length === 0 && <Empty>Ingen beskeder endnu. Skriv et spørgsmål, så svarer {me === 'client' ? site.trainerName : 'kunden'} her.</Empty>}
        {msgs.map((m) =>
          m.text.includes('har startet et videokald') ? (
            <CallCard key={m.id} text={m.text} at={m.createdAt} mine={m.from === me} clientId={clientId} me={me} />
          ) : (
            <div key={m.id} className={`bubble ${m.from === me ? 'me' : 'them'}`}>
              <Linkify text={m.text} />
              <time>{relative(m.createdAt)}</time>
            </div>
          ),
        )}
        <div ref={end} />
      </div>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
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
        <button className="icon-btn accent" disabled={!text.trim()} aria-label="Send">
          <Icon name="arrow-right" />
        </button>
      </form>
    </div>
  )
}

// ---------- Program (visning) ----------

export function ProgramView({ program, db, action }: { program: Program; db: Db; action?: (dayId: string) => React.ReactNode }) {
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
      {program.days.map((day) => (
        <section key={day.id} className="panel tight day-block">
          <div className="panel-head">
            <div>
              <h3>{day.name}</h3>
              <p className="small muted">
                {day.items.length} øvelser, ca. {duration(estimatedMinutes(day))}
              </p>
            </div>
            {action?.(day.id)}
          </div>
          <div className="table-scroll">
            <table className="rx-table cards">
              <thead>
                <tr>
                  <th>Øvelse</th>
                  <th>Sæt × reps</th>
                  <th>Vægt</th>
                  <th>Pause</th>
                </tr>
              </thead>
              <tbody>
                {day.items.map((it) => {
                  const ex = exs.get(it.exerciseId)
                  return (
                    <tr key={it.id}>
                      <td>
                        <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                          {ex && <ExerciseArt ex={ex} size={56} />}
                          <div className="grow">
                        <ExerciseCell ex={ex} />
                        {it.note && <p className="small" style={{ marginTop: 4 }}>{it.note}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="n" data-label="Sæt × reps">
                        {it.sets} × {it.reps}
                      </td>
                      <td className="n" data-label="Vægt">{it.load || '–'}</td>
                      <td className="n" data-label="Pause">{fmtRest(it.restSec)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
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
          Sådan gør du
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

export function SlotPicker(props: { from: Date; days: number; value: string | null; onChange: (iso: string) => void; highlightFrom?: Date }) {
  const db = useDb()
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
      {byDay.map(([k, list]) => (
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

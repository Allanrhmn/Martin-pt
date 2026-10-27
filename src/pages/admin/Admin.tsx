import React, { useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { payState, readinessScore, activeProgram, attentionList, cancelBooking, clients, saveAvailability, unreadForTrainer, upcoming } from '../../data/api'
import type { AvailabilityWindow, Profile, Settings } from '../../data/types'
import { PageHead, Shell } from '../../components/Shell'
import { Avatar, ConfirmButton, Empty, Field, NumInput, ReadinessChip, useToast } from '../../components/ui'
import { Icon } from '../../components/icons'
import { ChatThread, VideoCallButton } from '../../components/shared'
import { dayLong, daysAgo, relative, startOfDay, time, uid } from '../../lib/util'
import { ClientDetail, DeleteClientButton } from './ClientDetail'
import { ExerciseLibrary, ProgramEditorPage, TemplateList } from './Library'
import { MyProfile } from './MyProfile'
import { PricingPage } from './Pricing'
import { AboutContent } from '../public/Public'

export function AdminApp({ me }: { me: Profile }) {
  const db = useDb()
  const { parts, nav } = useRouter()
  const section = parts[1] ?? ''
  const unread = unreadForTrainer(db)
  const items = [
    { path: '', label: 'Oversigt', icon: 'home', primary: true },
    { path: 'kunder', label: 'Kunder', icon: 'users', primary: true },
    { path: 'kalender', label: 'Kalender', icon: 'calendar', primary: true },
    { path: 'beskeder', label: 'Beskeder', icon: 'chat', count: unread, primary: true },
    { path: 'programmer', label: 'Programmer', icon: 'clipboard' },
    { path: 'ovelser', label: 'Øvelser', icon: 'dumbbell' },
    { path: 'priser', label: 'Priser', icon: 'card' },
    { path: 'profil', label: 'Min profil', icon: 'user' },
  ]
  return (
    <Shell me={me} items={items} base="admin">
      {section === '' && <Overview me={me} />}
      {section === 'kunder' && (parts[2] ? <ClientDetail clientId={parts[2]} /> : <ClientList />)}
      {section === 'programmer' && (parts[2] ? <ProgramEditorPage programId={parts[2]} /> : <TemplateList />)}
      {section === 'ovelser' && <ExerciseLibrary />}
      {section === 'priser' && <PricingPage />}
      {section === 'kalender' && <Calendar />}
      {section === 'beskeder' && <Messages />}
      {section === 'profil' && (parts[2] === 'vis' ? <><PageHead title="Sådan ser kunderne din side" back={{ label: 'Min profil', onClick: () => nav('admin/profil') }} /><AboutContent /></> : <MyProfile />)}
    </Shell>
  )
}

const ATT: Record<string, [string, string, string, string]> = {
  besked: ['chat', 'accent', 'Svar', '/beskeder'],
  skade: ['alert', 'warn', 'Læs svar', '/profil'],
  feedback: ['chart', 'info', 'Giv feedback', '/log'],
  dagsform: ['heart', 'danger', 'Se pas', '/log'],
  program: ['clipboard', 'warn', 'Lav program', '/program'],
  inaktiv: ['clock', 'muted', 'Skriv', '/beskeder'],
}

function Overview({ me }: { me: Profile }) {
  const db = useDb()
  const { nav } = useRouter()
  const att = attentionList(db)
  const next = upcoming(db).filter((b) => new Date(b.start).getTime() < Date.now() + 7 * 86400000)
  const cs = clients(db)
  const name = (id: string) => db.profiles.find((p) => p.id === id)?.name ?? 'Ukendt'
  const weekLogs = db.logs.filter((l) => l.finishedAt && daysAgo(l.startedAt) < 7).length
  return (
    <>
      <div className="greet">
        <Avatar name={me.name} photo={me.photo} size={48} />
        <div className="grow">
          <p className="small muted">{dayLong(new Date())}</p>
          <h1>Hej {me.name}</h1>
        </div>
      </div>
      <div className="stack-lg">
        <div className="stat-tiles">
          <div className="stat-tile accent">
            <Icon name="users" size={26} />
            <div>
              <b>{cs.length}</b>
              <span className="small muted">kunder</span>
            </div>
          </div>
          <div className="stat-tile">
            <span className="tile-ico"><Icon name="calendar" /></span>
            <div>
              <b>{next.length}</b>
              <span className="small muted">møder de næste 7 dage</span>
            </div>
          </div>
          <div className="stat-tile">
            <span className="tile-ico"><Icon name="flame" /></span>
            <div>
              <b>{weekLogs}</b>
              <span className="small muted">loggede pas den sidste uge</span>
            </div>
          </div>
        </div>
        <div className="grid-2">
          <section className="panel tight">
            <div className="panel-head">
              <h3>Kræver opmærksomhed</h3>
              <span className="pill">{att.length}</span>
            </div>
            {att.length === 0 ? (
              <Empty icon="check">Ingen kunder kræver noget lige nu.</Empty>
            ) : (
              <ul className="list">
                {att.map((a, i) => (
                  <li key={i} className="hover">
                    <button className="rowlink" onClick={() => nav(`admin/kunder/${a.clientId}${ATT[a.kind][3]}`)}>
                      <span className={`tile-ico ${ATT[a.kind][1]}`}>
                        <Icon name={ATT[a.kind][0]} />
                      </span>
                      <span className="grow">{a.text}</span>
                      <span className="pill solid">{ATT[a.kind][2]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel tight">
            <div className="panel-head">
              <h3>Næste 7 dage</h3>
              <button className="btn quiet sm" onClick={() => nav('admin/kalender')}>
                Kalender
              </button>
            </div>
            {next.length === 0 ? (
              <Empty icon="calendar">Ingen møder i kalenderen.</Empty>
            ) : (
              <ul className="list">
                {next.map((b) => (
                  <li key={b.id} className="hover">
                    <button className="rowlink" onClick={() => nav(`admin/kunder/${b.clientId}`)}>
                      <span className="when" style={{ minWidth: 118 }}>{relative(b.start)}</span>
                      <span className="grow">
                        <b>{name(b.clientId)}</b>
                        <span className="small muted"> · {b.kind}</span>
                        {b.note && <span className="booking-note">“{b.note}”</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

function ClientList() {
  const db = useDb()
  const { nav } = useRouter()
  const [q, setQ] = useState('')
  const list = clients(db).filter((c) => (c.name + c.email).toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHead title="Kunder" />
      <div className="stack">
        <input id="client-search" placeholder="Søg på navn eller e-mail" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 360 }} />
        {list.length === 0 ? (
          <Empty icon="search">Ingen kunder matcher søgningen.</Empty>
        ) : (
          <div className="client-grid">
            {list.map((c) => {
              const prog = activeProgram(db, c.id)
              const unread = unreadForTrainer(db, c.id)
              const next = upcoming(db, c.id)[0]
              const isNew = daysAgo(c.createdAt) < 7
              const lastLog = db.logs.filter((l) => l.clientId === c.id && l.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
              return (
                <article key={c.id} className="client-card glass">
                  <button className="client-main" onClick={() => nav(`admin/kunder/${c.id}`)}>
                    <Avatar name={c.name} photo={c.photo} size={56} />
                    <span className="grow" style={{ minWidth: 0 }}>
                      <b style={{ display: 'block', fontSize: '1.05rem' }}>{c.name}</b>
                      <span className="small muted" style={{ display: 'block' }}>{prog ? prog.name : 'Intet program endnu'}</span>
                    </span>
                    <Icon name="chevron-right" className="muted" />
                  </button>
                  <div className="row" style={{ gap: 6 }}>
                    {isNew && <span className="pill accent">Ny kunde</span>}
                    {!prog && <span className="pill warn">Mangler program</span>}
                    {db.pricing.paymentsEnabled && (() => {
                      const st = payState(db.subscriptions.find((s) => s.clientId === c.id))
                      return <span className={`pill ${st.tone}`}>{st.label}</span>
                    })()}
                    {next && <span className="pill"><Icon name="calendar" size={13} />{relative(next.start)}</span>}
                    {lastLog && <span className="pill"><Icon name="dumbbell" size={13} />Sidste pas {relative(lastLog.startedAt).replace(/ kl\. .*/, '')}</span>}
                    {lastLog?.readiness && <ReadinessChip score={readinessScore(lastLog.readiness)} />}
                  </div>
                  <div className="client-actions">
                    <button className="btn ghost sm" onClick={() => nav(`admin/kunder/${c.id}/beskeder`)}>
                      <Icon name="chat" size={16} />
                      Besked
                      {!!unread && <span className="badge">{unread}</span>}
                    </button>
                    {db.trainer.videoLink && <VideoCallButton clientId={c.id} me="trainer" label="Video" />}
                    <button className="btn ghost sm" onClick={() => nav(`admin/kunder/${c.id}/log`)}>
                      <Icon name="chart" size={16} />
                      Log
                    </button>
                    <button className="btn ghost sm" onClick={() => nav(`admin/kunder/${c.id}/program`)}>
                      <Icon name="clipboard" size={16} />
                      Program
                    </button>
                    <DeleteClientButton clientId={c.id} name={c.name} className="btn ghost sm del" />
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

const WEEKDAYS = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag']

function Calendar() {
  const db = useDb()
  const { nav } = useRouter()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const list = upcoming(db)
  const byDay = new Map<number, typeof list>()
  for (const b of list) {
    const k = startOfDay(new Date(b.start)).getTime()
    byDay.set(k, [...(byDay.get(k) ?? []), b])
  }
  const name = (id: string) => db.profiles.find((p) => p.id === id)?.name ?? 'Ukendt'
  return (
    <>
      <PageHead
        title="Kalender"
        actions={
          <button className="btn ghost" onClick={() => setEditing(!editing)}>
            <Icon name={editing ? 'x' : 'clock'} size={18} />
            {editing ? 'Luk ledige tider' : 'Ret ledige tider'}
          </button>
        }
      />
      <div className="stack-lg">
        {editing && (
          <AvailabilityEditor
            windows={db.availability}
            settings={db.settings}
            onSave={(w, s) => {
              saveAvailability(w, s)
              setEditing(false)
              toast('Ledige tider gemt')
            }}
          />
        )}
        {!editing && (
          <section className="panel">
            <p className="label" style={{ marginBottom: 8 }}>
              Faste ledige tider
            </p>
            <div className="row" style={{ gap: 8 }}>
              {db.availability
                .slice()
                .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
                .map((w) => (
                  <span key={w.id} className="pill">
                    {WEEKDAYS[w.weekday - 1]} <span className="mono">{w.start.replace(':', '.')}–{w.end.replace(':', '.')}</span>
                  </span>
                ))}
            </div>
          </section>
        )}
        <section className="panel tight">
          <div className="panel-head">
            <h3>Kommende møder</h3>
          </div>
          {list.length === 0 ? (
            <Empty>Ingen bookinger endnu.</Empty>
          ) : (
            <ul className="list">
              {[...byDay.entries()].map(([k, bs]) => (
                <li key={k}>
                  <p className="label" style={{ marginBottom: 6, letterSpacing: '0.04em' }}>
                    {dayLong(new Date(k))}
                  </p>
                  <div className="stack" style={{ gap: 8 }}>
                    {bs.map((b) => (
                      <div key={b.id} className="row-between">
                        <span className="row">
                          <span className="when">
                            {time(b.start)}–{time(new Date(new Date(b.start).getTime() + b.minutes * 60000))}
                          </span>
                          <button className="btn quiet sm" onClick={() => nav(`admin/kunder/${b.clientId}`)}>
                            {name(b.clientId)}
                          </button>
                          <span className={`pill ${b.kind === 'Opstartsmøde' ? 'accent' : ''}`}>{b.kind}</span>
                          {b.kind === 'Videokald' && <VideoCallButton clientId={b.clientId} me="trainer" label="Start" />}
                          {b.note && <span className="booking-note">“{b.note}”</span>}
                        </span>
                        <ConfirmButton onConfirm={() => (cancelBooking(b.id), toast('Mødet er aflyst'))} confirmText="Aflys mødet">
                          Aflys
                        </ConfirmButton>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

function AvailabilityEditor(props: { windows: AvailabilityWindow[]; settings: Settings; onSave: (w: AvailabilityWindow[], s: Settings) => void }) {
  const [w, setW] = useState(props.windows.slice().sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start)))
  const [s, setS] = useState(props.settings)
  const invalid = w.some((x) => x.start >= x.end)
  return (
    <section className="panel stack-lg">
      <div className="stack">
        <h3>Faste ledige tider</h3>
        {w.map((x, i) => (
          <div key={x.id} className="row">
            <select id={`av-day-${x.id}`} value={x.weekday} onChange={(e) => setW(w.map((y, j) => (j === i ? { ...y, weekday: Number(e.target.value) } : y)))} style={{ width: 140 }}>
              {WEEKDAYS.map((d, k) => (
                <option key={d} value={k + 1}>
                  {d}
                </option>
              ))}
            </select>
            <input id={`av-start-${x.id}`} type="time" value={x.start} onChange={(e) => setW(w.map((y, j) => (j === i ? { ...y, start: e.target.value } : y)))} style={{ width: 120 }} />
            <span className="muted">til</span>
            <input id={`av-end-${x.id}`} type="time" value={x.end} onChange={(e) => setW(w.map((y, j) => (j === i ? { ...y, end: e.target.value } : y)))} style={{ width: 120 }} />
            <button className="btn quiet sm" onClick={() => setW(w.filter((_, j) => j !== i))}>
              Fjern
            </button>
          </div>
        ))}
        <div>
          <button className="btn ghost sm" onClick={() => setW([...w, { id: uid('av'), weekday: 1, start: '08:00', end: '12:00' }])}>
            Tilføj tidsrum
          </button>
        </div>
      </div>
      <div className="fields">
        <Field label="Længde pr. tid" hint="minutter">
          <NumInput id="av-slot" min={15} max={240} fallback={60} value={s.slotMinutes} onValue={(n) => setS({ ...s, slotMinutes: Math.round(n) })} />
        </Field>
        <Field label="Kan bookes" hint="uger frem">
          <NumInput id="av-weeks" min={1} max={12} fallback={4} value={s.bookAheadWeeks} onValue={(n) => setS({ ...s, bookAheadWeeks: Math.round(n) })} />
        </Field>
        <Field label="Varsel" hint="timer før">
          <NumInput id="av-notice" min={0} max={168} fallback={0} value={s.minNoticeHours} onValue={(n) => setS({ ...s, minNoticeHours: Math.round(n) })} />
        </Field>
      </div>
      {invalid && <p className="error">Sluttiden skal ligge efter starttiden.</p>}
      <div>
        <button className="btn" disabled={invalid} onClick={() => props.onSave(w, s)}>
          Gem ledige tider
        </button>
      </div>
    </section>
  )
}

function Messages() {
  const db = useDb()
  const cs = clients(db)
  const last = (id: string) => db.messages.filter((m) => m.clientId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const sorted = cs.slice().sort((a, b) => (last(b.id)?.createdAt ?? '').localeCompare(last(a.id)?.createdAt ?? ''))
  const [sel, setSel] = useState<string>(sorted[0]?.id ?? '')
  // På telefon vises enten listen eller samtalen
  const [showChat, setShowChat] = useState(false)
  return (
    <>
      <PageHead title="Beskeder" />
      <section className={`panel tight chat ${showChat ? 'show-chat' : ''}`}>
        <div className="chat-threads">
          {sorted.map((c) => {
            const m = last(c.id)
            const unread = unreadForTrainer(db, c.id)
            return (
              <button key={c.id} className="thread-btn" aria-current={sel === c.id} onClick={() => (setSel(c.id), setShowChat(true))}>
                <Avatar name={c.name} photo={c.photo} />
                <span className="grow" style={{ minWidth: 0 }}>
                  <b className="small">{c.name}</b>
                  <span className="small muted" style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {m ? m.text : 'Ingen beskeder'}
                  </span>
                </span>
                {!!unread && <span className="badge">{unread}</span>}
              </button>
            )
          })}
        </div>
        {sel ? (
          <ChatThread
            clientId={sel}
            me="trainer"
            title={(() => {
              const c = db.profiles.find((p) => p.id === sel)
              return c ? (
                <span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
                  <button className="icon-btn sm chat-back" onClick={() => setShowChat(false)} aria-label="Tilbage til alle samtaler">
                    <Icon name="chevron-left" size={18} />
                  </button>
                  <Avatar name={c.name} photo={c.photo} />
                  <b>{c.name}</b>
                </span>
              ) : null
            })()}
          />
        ) : (
          <Empty>Vælg en kunde</Empty>
        )}
      </section>
    </>
  )
}

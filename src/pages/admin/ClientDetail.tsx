import React, { useState } from 'react'
import { useRouter } from '../../router'
import { chooseView, useDb } from '../../data/store'
import {
  activeProgram,
  addNote,
  assignTemplate,
  book,
  cancelBooking,
  deleteGoal,
  deleteNote,
  emptyNutrition,
  emptyProgram,
  exerciseMap,
  saveAsTemplate,
  saveGoal,
  saveNutrition,
  saveProgram,
  publishProgram,
  unpublishProgram,
  toggleGoal,
  toggleNoteShared,
  giveFeedback,
  readinessScore,
  unreadForTrainer,
  deleteClient,
  clientPay,
  setClientBilling,
  kr,
  per,
  extraPrice,
} from '../../data/api'
import type { BookingKind, FoodItem, Goal, Meal, NutritionPlan } from '../../data/types'
import { FOODS, FOOD_CATEGORIES, type Food } from '../../data/foods'
import { dayTotals, fillFromFood, fmt, hasItems, mealTotals, unitOf } from '../../lib/nutrition'
import { PhotoEditor } from '../../components/ProfilePhoto'
import { ReadinessChip, Avatar, ConfirmButton, Empty, Field, LoadButton, MG, Modal, NumInput, Sparkline, Tabs, useToast } from '../../components/ui'
import { Icon } from '../../components/icons'
import { VolumeChart, ChatThread, GoalTree, ProgramView, SlotPicker, VideoCallButton, plusDays, weeksAhead } from '../../components/shared'
import { dateLong, dayLong, duration, relative, time, uid } from '../../lib/util'
import { exerciseTrend, fmtKg, trendLabel, weeklySetsByGroup, weeklyVolume } from '../../lib/training'

/** Knap og bekræftelse til at slette en kunde for altid */
export function DeleteClientButton({ clientId, name, className = 'btn quiet sm' }: { clientId: string; name: string; className?: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const { nav } = useRouter()
  const toast = useToast()
  const close = () => !busy && (setOpen(false), setErr(''))
  async function run() {
    setBusy(true)
    const r = await deleteClient(clientId)
    setBusy(false)
    if (!r.ok) return setErr(r.error ?? 'Kunden kunne ikke slettes.')
    setOpen(false)
    toast(`${name} er slettet`)
    nav('admin/kunder')
  }
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Icon name="trash" size={16} />
        Slet
      </button>
      {open && (
        <Modal
          title="Slet kunde"
          onClose={close}
          footer={
            <>
              <button className="btn ghost" onClick={close} disabled={busy}>Fortryd</button>
              <LoadButton className="btn danger" onClick={run} loading={busy} loadingText="Sletter">Slet for altid</LoadButton>
            </>
          }
        >
          <p>
            Vil du slette <b>{name}</b>? Login, program, træningslog, kost, mål, noter, beskeder og møder bliver slettet. Det kan ikke fortrydes.
          </p>
          {err && <p className="small" style={{ color: 'var(--danger)' }}>{err}</p>}
        </Modal>
      )}
    </>
  )
}

type Tab = 'profil' | 'program' | 'log' | 'kost' | 'maal' | 'noter' | 'beskeder' | 'moder'

export function ClientDetail({ clientId }: { clientId: string }) {
  const db = useDb()
  const { parts, nav } = useRouter()
  const [photo, setPhoto] = useState(false)
  const c = db.profiles.find((p) => p.id === clientId)
  if (!c) return <Empty>Kunden findes ikke længere.</Empty>
  const tab = (parts[3] as Tab) || 'profil'
  const unread = unreadForTrainer(db, clientId)
  const needFb = db.logs.filter((l) => l.clientId === clientId && l.finishedAt && !l.feedback && Date.now() - new Date(l.startedAt).getTime() < 7 * 86400000).length
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'profil', label: 'Profil' },
    { id: 'program', label: 'Program' },
    { id: 'log', label: 'Træningslog', count: needFb },
    { id: 'kost', label: 'Kost' },
    { id: 'maal', label: 'Mål' },
    { id: 'noter', label: 'Noter' },
    { id: 'beskeder', label: 'Beskeder', count: unread },
    { id: 'moder', label: 'Møder' },
  ]
  return (
    <>
      <button className="btn quiet sm back" onClick={() => nav('admin/kunder')}>
        <Icon name="chevron-left" size={18} />
        Alle kunder
      </button>
      <div className="client-head glass">
        <button type="button" className="avatar-btn" aria-label={c.photo ? 'Skift profilbillede' : 'Tilføj profilbillede'} onClick={() => setPhoto(true)}>
          <Avatar name={c.name} photo={c.photo} size={72} />
          <span className="cam"><Icon name="image" size={15} /></span>
        </button>
        <div className="grow" style={{ minWidth: 0 }}>
          <h1>{c.name}</h1>
          <span className="row small muted" style={{ gap: 14, marginTop: 4 }}>
            <span className="row" style={{ gap: 6 }}><Icon name="mail" size={16} />{c.email}</span>
            {c.phone && <span className="row" style={{ gap: 6 }}><Icon name="phone" size={16} />{c.phone}</span>}
          </span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" onClick={() => nav(`admin/kunder/${clientId}/beskeder`)}>
            <Icon name="chat" size={16} />
            Skriv
          </button>
          <button className="btn ghost sm" onClick={() => (chooseView(clientId), nav('kunde'))}>
            <Icon name="eye" size={16} />
            Se som kunde
          </button>
          <VideoCallButton clientId={clientId} me="trainer" />
          <button className="btn ghost sm" onClick={() => nav(`admin/kunder/${clientId}/log`)}>
            <Icon name="chart" size={16} />
            Feedback
          </button>
          <DeleteClientButton clientId={clientId} name={c.name} />
        </div>
      </div>
      {photo && (
        <Modal title={c.name} onClose={() => setPhoto(false)}>
          <PhotoEditor who={c} size={96} note="Kun du og kunden kan se billedet. Kunden kan selv skifte eller fjerne det." />
        </Modal>
      )}
      <Tabs tabs={tabs} value={tab} onChange={(t) => nav(`admin/kunder/${clientId}/${t}`)} />
      <div style={{ marginTop: 20 }}>
        {tab === 'profil' && <ProfileTab clientId={clientId} />}
        {tab === 'program' && <ProgramTab clientId={clientId} />}
        {tab === 'log' && <LogTab clientId={clientId} />}
        {tab === 'kost' && <NutritionTab clientId={clientId} key={clientId} />}
        {tab === 'maal' && <GoalsTab clientId={clientId} />}
        {tab === 'noter' && <NotesTab clientId={clientId} />}
        {tab === 'beskeder' && (
          <section className="panel tight">
            <ChatThread clientId={clientId} me="trainer" />
          </section>
        )}
        {tab === 'moder' && <MeetingsTab clientId={clientId} />}
      </div>
    </>
  )
}

function BillingPanel({ clientId }: { clientId: string }) {
  const db = useDb()
  const toast = useToast()
  const { sub, intake, state } = clientPay(db, clientId)
  const pkgs = db.pricing.packages.filter((p) => p.name && p.price)
  const plusMonth = () => {
    const d = new Date()
    d.setMonth(d.getMonth() + 1)
    return d.toISOString().slice(0, 10)
  }
  const [until, setUntil] = useState(intake?.manualPaidUntil?.slice(0, 10) ?? plusMonth())
  if (!db.pricing.paymentsEnabled && pkgs.length === 0 && !sub) return null
  const chosen = pkgs.find((p) => p.id === intake?.packageId)
  return (
    <section className="panel stack">
      <div className="row-between">
        <h3>Betaling</h3>
        <span className={`pill ${state.tone}`}>{state.label}</span>
      </div>
      {sub && sub.status !== 'none' && (
        <p className="small muted">
          Stripe: {sub.packageName ?? 'pakke'}
          {sub.amount ? `, ${kr(sub.amount / 100)}` : ''}
          {sub.currentPeriodEnd && `, ${sub.mode === 'subscription' && !sub.cancelAtPeriodEnd ? 'fornyes' : 'betalt til'} ${dateLong(sub.currentPeriodEnd)}`}
        </p>
      )}
      {intake?.manualPaidUntil && <p className="small muted">Du har registreret betaling til og med {dateLong(intake.manualPaidUntil)}.</p>}
      <div className="fields">
        <Field label="Pakke" hint="kunden ser den under Betaling">
          <select
            id="bill-pkg"
            value={intake?.packageId ?? ''}
            onChange={(e) => (setClientBilling(clientId, { packageId: e.target.value || undefined }), toast('Pakken er gemt'))}
          >
            <option value="">Ingen valgt</option>
            {pkgs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}, {kr(p.price!)} {per(p)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Betalt uden om Stripe til og med" hint="fx kontant eller MobilePay">
          <span className="row" style={{ flexWrap: 'nowrap' }}>
            <input id="bill-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
            <button type="button" className="btn ghost sm" onClick={() => (setClientBilling(clientId, { manualPaidUntil: until }), toast('Betalingen er registreret'))}>
              Gem
            </button>
          </span>
        </Field>
      </div>
      {chosen && !intake?.manualPaidUntil && state.tone !== 'ok' && <p className="small muted">Kunden har valgt {chosen.name}, men har ikke betalt endnu.</p>}
      {intake?.manualPaidUntil && (
        <div>
          <button type="button" className="btn quiet sm" onClick={() => (setClientBilling(clientId, { manualPaidUntil: undefined }), toast('Registreringen er fjernet'))}>
            Fjern registreret betaling
          </button>
        </div>
      )}
    </section>
  )
}

function ProfileTab({ clientId }: { clientId: string }) {
  return (
    <div className="stack-lg">
      <BillingPanel clientId={clientId} />
      <ProfileAnswers clientId={clientId} />
    </div>
  )
}

function ProfileAnswers({ clientId }: { clientId: string }) {
  const db = useDb()
  const i = db.intakes.find((x) => x.clientId === clientId)
  if (!i || !i.experience || i.goals.length + i.trainingPlaces.length === 0) return <Empty icon="note">Ingen tilmeldingssvar.</Empty>
  const rows: [string, string, React.ReactNode][] = [
    ['target', 'Mål', i.goals.join(', ')],
    ['trophy', 'Om 3 måneder vil kunden kunne', i.goalText || '–'],
    ['alert', 'Det har gjort det svært før', i.obstacles || '–'],
    ['calendar', 'Træning', `${i.daysPerWeek} gange om ugen, ${duration(i.sessionMinutes)} pr. gang`],
    ['dumbbell', 'Erfaring', i.experience],
    ['home', 'Vil træne', i.trainingPlaces.join(' og ')],
  ]
  return (
    <div className="grid-2">
      <section className="panel tight">
        <div className="panel-head">
          <h3>Mål og træning</h3>
          <span className="small muted">Tilmeldt {dateLong(i.createdAt)}</span>
        </div>
        <ul className="list">
          {rows.map(([icon, k, v]) => (
            <li key={k} className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 14 }}>
              <span className="tile-ico"><Icon name={icon} size={18} /></span>
              <div className="grow">
                <p className="label">{k}</p>
                <p className="pre">{v}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel tight" style={{ alignSelf: 'start' }}>
        <div className="panel-head">
          <h3>Skader</h3>
          {i.hasInjury ? <span className="pill warn">Tag hensyn</span> : <span className="pill ok">Ingen skader</span>}
        </div>
        <ul className="list">
          {!i.hasInjury && <li className="muted">Kunden har ikke nævnt skader eller smerter.</li>}
          {i.hasInjury && (
            <>
              {i.injuryAreas.length > 0 && (
                <li className="row" style={{ gap: 6 }}>
                  {i.injuryAreas.map((a) => (
                    <span key={a} className="pill warn">{a}</span>
                  ))}
                </li>
              )}
              {i.injuries && (
                <li>
                  <p className="label">Kundens beskrivelse</p>
                  <p className="pre">{i.injuries}</p>
                </li>
              )}
            </>
          )}
          <li className="small muted">Samtykke givet {dateLong(i.createdAt)}.</li>
        </ul>
      </section>
    </div>
  )
}

function ProgramTab({ clientId }: { clientId: string }) {
  const db = useDb()
  const { nav } = useRouter()
  const toast = useToast()
  const prog = activeProgram(db, clientId)
  const templates = db.programs.filter((p) => p.isTemplate)
  const [tpl, setTpl] = useState(templates[0]?.id ?? '')
  const older = db.programs.filter((p) => p.clientId === clientId && !p.active && !p.draft).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const drafts = db.programs.filter((p) => p.clientId === clientId && p.draft).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const firstName = db.profiles.find((x) => x.id === clientId)?.name.split(' ')[0] ?? 'Kunden'
  const unpaid = db.pricing.paymentsEnabled && !clientPay(db, clientId).paid
  const intake = db.intakes.find((x) => x.clientId === clientId)

  const assign = () => {
    const id = assignTemplate(tpl, clientId)
    if (id) {
      toast('Kladden er lavet. Kunden kan ikke se den endnu')
      nav(`admin/programmer/${id}`)
    }
  }
  const createNew = () => {
    const p = emptyProgram(clientId)
    p.name = 'Nyt program'
    saveProgram(p)
    nav(`admin/programmer/${p.id}`)
  }

  return (
    <div className="stack-lg">
      <section className="panel stack">
        <h3>{prog ? 'Skift program' : 'Giv kunden et program'}</h3>
        {intake && (
          <p className="small muted">
            Kunden vil træne {intake.daysPerWeek} gange om ugen, {intake.experience.toLowerCase()}, {intake.trainingPlaces.join(' og ').toLowerCase()}
          </p>
        )}
        <div className="row">
          <select id="tpl-pick" value={tpl} onChange={(e) => setTpl(e.target.value)} style={{ maxWidth: 340 }}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.days.length} dage)
              </option>
            ))}
          </select>
          <button className="btn" disabled={!tpl} onClick={assign}>
            Kopiér skabelon til kunden
          </button>
          <span className="muted small">eller</span>
          <button className="btn ghost" onClick={createNew}>
            Byg fra bunden
          </button>
        </div>
      </section>

      {drafts.length > 0 && (
        <section className="panel tight">
          <div className="panel-head">
            <h3>Kladder</h3>
            <span className="small muted">{firstName} kan ikke se dem{unpaid && <span className="pill warn" style={{ marginLeft: 8 }}>Ikke betalt</span>}</span>
          </div>
          <ul className="list">
            {drafts.map((p) => (
              <li key={p.id} className="row-between">
                <span>
                  <b>{p.name || 'Uden navn'}</b>
                  <span className="small muted">, {p.days.length} dage, opdateret {dateLong(p.updatedAt)}</span>
                </span>
                <span className="row">
                  <button className="btn ghost sm" onClick={() => nav(`admin/programmer/${p.id}`)}>
                    Ret
                  </button>
                  <button className="btn sm" onClick={() => (publishProgram(p.id), toast(`${firstName} kan nu se programmet`))}>
                    Giv {firstName} adgang
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {prog ? (
        <section className="stack">
          <div className="row-between">
            <div>
              <p className="label">Aktivt program</p>
              <h2>{prog.name}</h2>
              <p className="small muted">
                {prog.weeks} uger, opdateret {dateLong(prog.updatedAt)}
              </p>
            </div>
            <div className="row">
              <button className="btn quiet sm" onClick={() => (unpublishProgram(prog.id), toast('Programmet er skjult for kunden'))}>
                Skjul for kunden
              </button>
              <button className="btn ghost sm" onClick={() => (saveAsTemplate(prog.id), toast('Gemt som skabelon'))}>
                Gem som skabelon
              </button>
              <button className="btn sm" onClick={() => nav(`admin/programmer/${prog.id}`)}>
                Ret program
              </button>
            </div>
          </div>
          <ProgramView program={prog} db={db} />
        </section>
      ) : (
        <Empty>{drafts.length ? `${firstName} har ikke adgang til et program endnu.` : 'Intet aktivt program.'}</Empty>
      )}

      {older.length > 0 && (
        <section className="panel tight">
          <div className="panel-head">
            <h3>Tidligere programmer</h3>
          </div>
          <ul className="list">
            {older.map((p) => (
              <li key={p.id} className="row-between">
                <span>
                  <b>{p.name}</b>
                  <span className="small muted">, {dateLong(p.createdAt)}</span>
                </span>
                <span className="row">
                  <button className="btn ghost sm" onClick={() => (publishProgram(p.id), toast('Programmet er aktivt igen'))}>
                    Gør aktivt
                  </button>
                  <button className="btn quiet sm" onClick={() => nav(`admin/programmer/${p.id}`)}>
                    Åbn
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function LogTab({ clientId }: { clientId: string }) {
  const db = useDb()
  const exs = exerciseMap(db)
  const prog = activeProgram(db, clientId)
  const logs = db.logs.filter((l) => l.clientId === clientId && l.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  const [open, setOpen] = useState<string | null>(logs[0]?.id ?? null)
  const progExercises = prog ? [...new Set(prog.days.flatMap((d) => d.items.map((i) => i.exerciseId)))] : []
  const volume = weeklySetsByGroup(db.logs, clientId, (id) => exs.get(id)?.group)
  const planned = new Map(prog?.days.flatMap((d) => d.items.map((i) => [i.id, i] as const)) ?? [])

  if (!logs.length) return <Empty>Kunden har ikke logget nogen pas endnu.</Empty>
  return (
    <div className="stack-lg">
      <div className="grid-2">
        {progExercises.length > 0 && (
          <section className="panel tight">
            <div className="panel-head">
              <h3>Udvikling pr. øvelse</h3>
              <span className="small muted">estimeret 1RM</span>
            </div>
            <ul className="list">
              {progExercises.map((id) => {
                const ex = exs.get(id)
                const t = exerciseTrend(db.logs, clientId, id)
                if (!ex || !t.points.length) return null
                const cls = t.trend === 'op' ? 'ok' : t.trend === 'ned' ? 'danger' : t.trend === 'stille' ? 'warn' : ''
                return (
                  <li key={id} className="trend-row">
                    <span className="grow">
                      <b className="small">{ex.name}</b>
                      <span className="small muted mono" style={{ display: 'block' }}>
                        {fmtKg(Math.round(t.points[t.points.length - 1]!))}
                      </span>
                    </span>
                    <Sparkline points={t.points} />
                    <span className={`pill ${cls}`} style={{ minWidth: 112, justifyContent: 'center' }}>{trendLabel[t.trend]}</span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        <section className="panel tight">
          <div className="panel-head">
            <h3>Sæt pr. muskelgruppe</h3>
            <span className="small muted">seneste 7 dage</span>
          </div>
          {volume.size === 0 ? (
            <Empty>Ingen pas de sidste 7 dage.</Empty>
          ) : (
            <ul className="list">
              {[...volume.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([g, n]) => (
                  <li key={g} className="row-between">
                    <MG group={g as never} />
                    <span className="row" style={{ gap: 8 }}>
                      <span style={{ display: 'inline-block', height: 6, width: n * 8, maxWidth: 160, borderRadius: 3, background: 'var(--accent-text)' }} />
                      <span className="mono small">{n}</span>
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel stack">
        <h3>Løftet pr. uge</h3>
        <VolumeChart weeks={weeklyVolume(db.logs, clientId, 8)} />
      </section>
      <section className="panel tight">
        <div className="panel-head">
          <h3>Pas</h3>
          <span className="small muted">{logs.length} i alt</span>
        </div>
        <ul className="list">
          {logs.map((l) => {
            const mins = l.finishedAt ? Math.round((new Date(l.finishedAt).getTime() - new Date(l.startedAt).getTime()) / 60000) : 0
            const itemIds = [...new Set(l.sets.map((s) => s.itemId))]
            return (
              <li key={l.id}>
                <button className="rowlink" onClick={() => setOpen(open === l.id ? null : l.id)} aria-expanded={open === l.id}>
                  <span className="tile-ico"><Icon name="dumbbell" /></span>
                  <span className="grow">
                    <b>{l.dayName}</b>
                    <span className="small muted" style={{ display: 'block' }}>{relative(l.startedAt)}, {duration(mins)}, {l.sets.filter((s) => s.done).length} sæt</span>
                    {l.readiness && (
                      <span className="row" style={{ gap: 6, marginTop: 4 }}>
                        <ReadinessChip score={readinessScore(l.readiness)} />
                        <span className="small muted">Søvn {l.readiness.sleep}, energi {l.readiness.energy}, ømhed {l.readiness.soreness}</span>
                      </span>
                    )}
                  </span>
                  <Icon name={open === l.id ? 'arrow-up' : 'arrow-down'} size={18} className="muted" />
                </button>
                {open === l.id && (
                  <div className="stack" style={{ marginTop: 10 }}>
                    {l.comment && (
                      <p className="notice info">
                        <Icon name="chat" size={18} />
                        <span>Kundens kommentar: “{l.comment}”</span>
                      </p>
                    )}
                    <div className="table-scroll">
                      <table className="rx-table cards two">
                        <thead>
                          <tr>
                            <th>Øvelse</th>
                            <th>Planlagt</th>
                            <th>Faktisk</th>
                          </tr>
                        </thead>
                        <tbody>
                          {itemIds.map((iid) => {
                            const sets = l.sets.filter((s) => s.itemId === iid)
                            const p = planned.get(iid)
                            const ex = exs.get(sets[0]!.exerciseId)
                            return (
                              <tr key={iid}>
                                <td>{ex?.name ?? 'Slettet øvelse'}</td>
                                <td className="n muted" data-label="Planlagt">{p ? `${p.sets} × ${p.reps}, ${p.load}` : '–'}</td>
                                <td className="n" data-label="Faktisk">
                                  {sets
                                    .filter((s) => s.done)
                                    .map((s) => (s.weight != null ? `${String(s.weight).replace('.', ',')}×${s.reps}` : `${s.reps}`))
                                    .join('  ') || 'Ikke lavet'}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                    <FeedbackBox logId={l.id} current={l.feedback?.text ?? ''} sentAt={l.feedback?.createdAt} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function NutritionTab({ clientId }: { clientId: string }) {
  const db = useDb()
  const toast = useToast()
  const existing = db.nutrition.find((n) => n.clientId === clientId)
  const [p, setP] = useState<NutritionPlan>(existing ? structuredClone(existing) : emptyNutrition(clientId))
  const first = db.profiles.find((x) => x.id === clientId)?.name.split(' ')[0] ?? 'Kunden'
  const others = db.nutrition.filter((n) => n.clientId !== clientId && n.meals.length > 0)
  const num = (v: string) => (v === '' ? null : Number(v))
  const total = dayTotals(p)
  const setMeal = (i: number, fn: (m: Meal) => Meal) => setP({ ...p, meals: p.meals.map((m, j) => (j === i ? fn(m) : m)) })
  const setItem = (mi: number, ii: number, patch: Partial<FoodItem>, recalc: boolean) =>
    setMeal(mi, (m) => ({
      ...m,
      items: (m.items ?? []).map((it, j) => {
        if (j !== ii) return it
        const next = { ...it, ...patch }
        return recalc ? fillFromFood(next) : next
      }),
    }))
  const blankItem = (): FoodItem => ({ id: uid('f'), food: '', grams: null, kcal: null, protein: null, carbs: null, fat: null })
  const [picking, setPicking] = useState<number | null>(null)
  const addFood = (mi: number, f: Food) => {
    setMeal(mi, (m) => ({ ...m, items: [...(m.items ?? []), fillFromFood({ ...blankItem(), food: f.name, grams: f.piece ?? 100, unit: f.unit ?? 'g' })] }))
    toast(`${f.name} tilføjet`)
  }

  const save = (draft: boolean) => {
    saveNutrition({ ...p, draft })
    setP({ ...p, draft })
    toast(draft ? `Gemt som kladde. ${first} kan ikke se kostplanen endnu` : `Gemt. ${first} kan se kostplanen`)
  }

  return (
    <form
      className="stack-lg"
      onSubmit={(e) => {
        e.preventDefault()
        save(!!p.draft)
      }}
    >
      <datalist id="foods">
        {FOODS.map((f) => (
          <option key={f.name} value={f.name} />
        ))}
      </datalist>

      <div className="row-between">
        <span className="row" style={{ gap: 8 }}>
          <span className={`pill ${p.draft ? 'warn' : 'ok'}`}>{p.draft ? `Kladde, ${first} kan ikke se den` : `${first} kan se kostplanen`}</span>
          {db.pricing.paymentsEnabled && !clientPay(db, clientId).paid && <span className="pill warn">Ikke betalt</span>}
        </span>
        {others.length > 0 && (
          <select
            id="nu-copy"
            value=""
            style={{ width: 'auto', minHeight: 40 }}
            onChange={(e) => {
              const src = others.find((o) => o.clientId === e.target.value)
              if (!src) return
              setP({ ...structuredClone(src), clientId, draft: true, meals: src.meals.map((m) => ({ ...structuredClone(m), id: uid('m'), items: (m.items ?? []).map((it) => ({ ...it, id: uid('f') })) })) })
              toast('Kostplanen er kopieret. Husk at gemme')
            }}
          >
            <option value="">Kopiér kostplan fra …</option>
            {others.map((o) => (
              <option key={o.clientId} value={o.clientId}>
                {db.profiles.find((x) => x.id === o.clientId)?.name ?? 'Kunde'}
              </option>
            ))}
          </select>
        )}
      </div>

      <section className="panel stack">
        <h3>Dagligt mål</h3>
        <div className="fields">
          {(
            [
              ['calories', 'Kalorier', 'kcal'],
              ['protein', 'Protein', 'g'],
              ['carbs', 'Kulhydrat', 'g'],
              ['fat', 'Fedt', 'g'],
            ] as const
          ).map(([k, label, unit]) => (
            <Field key={k} label={label} hint={unit}>
              <input id={`nu-${k}`} type="number" min={0} inputMode="numeric" value={p[k] ?? ''} onChange={(e) => setP({ ...p, [k]: num(e.target.value) })} />
            </Field>
          ))}
        </div>
        {p.protein != null && p.carbs != null && p.fat != null && (
          <p className="small muted">
            Makroerne giver <span className="mono">{(p.protein * 4 + p.carbs * 4 + p.fat * 9).toLocaleString('da-DK')}</span> kcal.
          </p>
        )}
      </section>

      <section className="panel stack">
        <Field label="Vejledning">
          <textarea id="nu-guidance" rows={4} value={p.guidance} onChange={(e) => setP({ ...p, guidance: e.target.value })} placeholder="Fx: Spis protein til hvert måltid. Drik 2 liter vand om dagen." />
        </Field>
      </section>

      {p.meals.map((m, mi) => {
        const t = mealTotals(m)
        return (
          <section key={m.id} className="panel stack meal-edit">
            <div className="meal-head">
              <input id={`meal-n-${m.id}`} className="meal-name" value={m.name} onChange={(e) => setMeal(mi, (x) => ({ ...x, name: e.target.value }))} placeholder="Måltid" aria-label="Måltid" />
              <input id={`meal-t-${m.id}`} className="meal-time" value={m.time ?? ''} onChange={(e) => setMeal(mi, (x) => ({ ...x, time: e.target.value }))} placeholder="kl." aria-label="Tidspunkt" />
              <ConfirmButton className="btn quiet sm" onConfirm={() => setP({ ...p, meals: p.meals.filter((_, j) => j !== mi) })} confirmText="Fjern måltid">
                <Icon name="trash" size={16} />
              </ConfirmButton>
            </div>
            {(m.items ?? []).length > 0 && (
              <div className="food-table">
                <div className="food-row head">
                  <span>Fødevare</span>
                  <span>Mængde</span>
                  <span>kcal</span>
                  <span>Protein</span>
                  <span>Kulh.</span>
                  <span>Fedt</span>
                  <span />
                </div>
                {(m.items ?? []).map((it, ii) => (
                  <div className="food-row" key={it.id}>
                    <input list="foods" id={`fd-${it.id}`} value={it.food} placeholder="Søg fx havregryn" onChange={(e) => setItem(mi, ii, { food: e.target.value }, true)} aria-label="Fødevare" />
                    <span className="amount">
                      <NumInput id={`fg-${it.id}`} value={it.grams} onValue={(n) => setItem(mi, ii, { grams: n }, true)} min={0} aria-label="Mængde" placeholder="0" />
                      <select id={`fu-${it.id}`} value={unitOf(it)} onChange={(e) => setItem(mi, ii, { unit: e.target.value as 'g' | 'ml' }, true)} aria-label="Enhed">
                        <option value="g">g</option>
                        <option value="ml">ml</option>
                      </select>
                    </span>
                    <NumInput id={`fk-${it.id}`} value={it.kcal} onValue={(n) => setItem(mi, ii, { kcal: n }, false)} min={0} aria-label="kcal" placeholder="kcal" />
                    <NumInput id={`fp-${it.id}`} value={it.protein} onValue={(n) => setItem(mi, ii, { protein: n }, false)} min={0} aria-label="Protein" placeholder="prot." />
                    <NumInput id={`fc-${it.id}`} value={it.carbs} onValue={(n) => setItem(mi, ii, { carbs: n }, false)} min={0} aria-label="Kulhydrat" placeholder="kulh." />
                    <NumInput id={`ff-${it.id}`} value={it.fat} onValue={(n) => setItem(mi, ii, { fat: n }, false)} min={0} aria-label="Fedt" placeholder="fedt" />
                    <button type="button" className="icon-btn sm" aria-label="Fjern" onClick={() => setMeal(mi, (x) => ({ ...x, items: (x.items ?? []).filter((_, j) => j !== ii) }))}>
                      <Icon name="x" size={16} />
                    </button>
                  </div>
                ))}
                <div className="food-row total">
                  <span>I alt</span>
                  <span />
                  <span>{fmt(t.kcal)}</span>
                  <span>{fmt(t.protein)} g</span>
                  <span>{fmt(t.carbs)} g</span>
                  <span>{fmt(t.fat)} g</span>
                  <span />
                </div>
              </div>
            )}
            <div className="row">
              <button type="button" className="btn ghost sm" onClick={() => setPicking(mi)}>
                <Icon name="plus" size={16} />
                Fødevare
              </button>
              <button type="button" className="btn quiet sm" onClick={() => setMeal(mi, (x) => ({ ...x, items: [...(x.items ?? []), blankItem()] }))}>
                Egen fødevare
              </button>
            </div>
            <Field label="Note" hint="valgfri">
              <input id={`meal-x-${m.id}`} value={m.text} onChange={(e) => setMeal(mi, (x) => ({ ...x, text: e.target.value }))} placeholder="Fx kan byttes med skyr og bær" />
            </Field>
          </section>
        )
      })}

      <div className="row">
        <button type="button" className="btn ghost" onClick={() => setP({ ...p, meals: [...p.meals, { id: uid('m'), name: '', time: '', text: '', items: [] }] })}>
          <Icon name="plus" size={18} />
          Måltid
        </button>
      </div>

      {picking != null && p.meals[picking] && (
        <FoodPicker title={`Tilføj til ${p.meals[picking]!.name || 'måltid'}`} onPick={(f) => addFood(picking, f)} onClose={() => setPicking(null)} />
      )}

      {hasItems(p) && (
        <section className="panel stack day-total">
          <h3>Hele dagen</h3>
          <div className="macro-bars">
            {(
              [
                ['Kalorier', total.kcal, p.calories, 'kcal'],
                ['Protein', total.protein, p.protein, 'g'],
                ['Kulhydrat', total.carbs, p.carbs, 'g'],
                ['Fedt', total.fat, p.fat, 'g'],
              ] as const
            ).map(([label, v, goal, unit]) => (
              <div key={label} className="macro-bar">
                <span className="row-between small">
                  <b>{label}</b>
                  <span className="muted">
                    {fmt(v)}
                    {goal ? ` / ${goal.toLocaleString('da-DK')}` : ''} {unit}
                  </span>
                </span>
                {goal ? (
                  <span className={`goal-bar ${v > goal * 1.1 ? 'over' : ''}`}>
                    <i style={{ width: `${Math.min(100, (v / goal) * 100)}%` }} />
                  </span>
                ) : null}
              </div>
            ))}
          </div>
          <p className="small muted">Tallene er cirka-værdier. Ret dem, hvis du har mere præcise tal.</p>
        </section>
      )}

      <div className="row">
        {p.draft ? (
          <>
            <button className="btn ghost">Gem kladde</button>
            <button type="button" className="btn" onClick={() => save(false)}>
              Gem og giv {first} adgang
            </button>
          </>
        ) : (
          <>
            <button className="btn">Gem kostplan</button>
            <button type="button" className="btn quiet" onClick={() => save(true)}>
              Skjul for {first}
            </button>
          </>
        )}
      </div>
    </form>
  )
}

/** Vælg fødevare efter kategori eller søgning */
function FoodPicker({ title, onPick, onClose }: { title: string; onPick: (f: Food) => void; onClose: () => void }) {
  const [cat, setCat] = useState<string>(FOOD_CATEGORIES[0])
  const [q, setQ] = useState('')
  const search = q.trim().toLowerCase()
  const list = FOODS.filter((f) => (search ? f.name.toLowerCase().includes(search) : f.category === cat))
  return (
    <Modal title={title} onClose={onClose} wide footer={<button className="btn" onClick={onClose}>Færdig</button>}>
      <div className="stack">
        <div className="search">
          <Icon name="search" size={18} />
          <input id="food-q" placeholder="Søg fx skyr, laks eller ris" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </div>
        {!search && (
          <div className="chips-scroll">
            {FOOD_CATEGORIES.map((c) => (
              <button key={c} type="button" className="toggle sm" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
        )}
        <ul className="pick-list food-pick">
          {list.map((f) => (
            <li key={f.name}>
              <span className="grow" style={{ minWidth: 0 }}>
                <b className="small" style={{ display: 'block' }}>{f.name}</b>
                <span className="small muted">
                  {search && `${f.category}, `}
                  {fmt(f.kcal)} kcal, {fmt(f.protein)} g protein pr. 100 {f.unit ?? 'g'}{f.piece ? `, 1 stk. ≈ ${f.piece} g` : ''}
                </span>
              </span>
              <button type="button" className="icon-btn accent sm" onClick={() => onPick(f)} aria-label={`Tilføj ${f.name}`}>
                <Icon name="plus" size={18} />
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="muted small">Ingen fødevarer matcher. Brug “Egen fødevare”.</li>}
        </ul>
      </div>
    </Modal>
  )
}

type GoalDraft = { id?: string; title: string; target: string; deadline: string; parentId: string; done: boolean; term: 'short' | 'long' }

function GoalsTab({ clientId }: { clientId: string }) {
  const db = useDb()
  const intake = db.intakes.find((x) => x.clientId === clientId)
  const goals = db.goals.filter((g) => g.clientId === clientId)
  const [edit, setEdit] = useState<GoalDraft | null>(null)
  const blank = (term: 'short' | 'long', parentId = '', title = ''): GoalDraft => ({ title, target: '', deadline: '', parentId, done: false, term })
  const open = (g: Goal) =>
    setEdit({ id: g.id, title: g.title, target: g.target, deadline: g.deadline.slice(0, 10), parentId: g.parentId ?? '', done: g.done, term: g.term === 'short' || g.parentId ? 'short' : 'long' })
  return (
    <div className="stack-lg">
      {intake?.goalText && (
        <section className="panel goal-draft">
          <span className="small muted">Kundens udkast fra tilmeldingen</span>
          <blockquote>“{intake.goalText}”</blockquote>
          {intake.goals.length > 0 && <p className="small muted" style={{ marginBottom: 12 }}>{intake.goals.join(', ')}</p>}
          <button className="btn ghost sm" onClick={() => setEdit(blank('long', '', intake.goalText))}>
            Brug som langsigtet mål
          </button>
        </section>
      )}
      <div className="row">
        <button className="btn" onClick={() => setEdit(blank('short'))}>
          <Icon name="plus" size={18} />
          Kortsigtet mål
        </button>
        <button className="btn ghost" onClick={() => setEdit(blank('long'))}>
          <Icon name="plus" size={18} />
          Langsigtet mål
        </button>
      </div>
      {goals.length === 0 ? (
        <Empty icon="target">Ingen mål endnu. Sæt et kortsigtet mål for de næste uger, eller et langsigtet mål, som du deler op i kortsigtede mål.</Empty>
      ) : (
        <GoalTree
          goals={goals}
          actions={(g, isRoot) => (
            <>
              {isRoot && (
                <button className="btn ghost sm" onClick={() => setEdit(blank('short', g.id))}>
                  <Icon name="plus" size={16} />
                  Kortsigtet mål
                </button>
              )}
              <button className="icon-btn sm" onClick={() => toggleGoal(g.id)} aria-label={g.done ? 'Sæt i gang igen' : 'Markér som nået'} title={g.done ? 'Sæt i gang igen' : 'Markér som nået'}>
                <Icon name={g.done ? 'x' : 'check'} size={18} />
              </button>
              <button className="icon-btn sm" onClick={() => open(g)} aria-label="Ret mål" title="Ret">
                <Icon name="edit" size={18} />
              </button>
            </>
          )}
        />
      )}
      {edit && <GoalModal clientId={clientId} draft={edit} goals={goals} onClose={() => setEdit(null)} />}
    </div>
  )
}

function GoalModal({ clientId, draft, goals, onClose }: { clientId: string; draft: GoalDraft; goals: Goal[]; onClose: () => void }) {
  const [f, setF] = useState(draft)
  const hasKids = !!f.id && goals.some((g) => g.parentId === f.id)
  const roots = goals.filter((g) => !g.parentId && g.term !== 'short' && g.id !== f.id)
  const isSub = f.term === 'short'
  const save = () => {
    if (!f.title.trim()) return
    saveGoal({
      id: f.id,
      clientId,
      title: f.title.trim(),
      target: f.target.trim(),
      deadline: f.deadline ? new Date(f.deadline).toISOString() : '',
      done: f.done,
      parentId: isSub && f.parentId ? f.parentId : undefined,
      term: f.term,
    })
    onClose()
  }
  return (
    <Modal
      title={f.id ? 'Ret mål' : isSub ? 'Nyt kortsigtet mål' : 'Nyt langsigtet mål'}
      onClose={onClose}
      footer={
        <>
          {f.id && (
            <ConfirmButton onConfirm={() => (deleteGoal(f.id!), onClose())} confirmText={hasKids ? 'Slet med delmål' : 'Slet'}>
              Slet
            </ConfirmButton>
          )}
          <span className="grow" />
          <button className="btn ghost" onClick={onClose}>Fortryd</button>
          <button className="btn" onClick={save} disabled={!f.title.trim()}>Gem</button>
        </>
      }
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Field label="Mål">
          <textarea id="goal-title" rows={2} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={isSub ? 'Fx Squat 60 kg × 5' : 'Fx Løbe 5 km uden pause'} autoFocus />
        </Field>
        <div className="fields">
          <Field label="Målepunkt" hint="valgfrit">
            <input id="goal-target" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder="Fx 60 kg × 5" />
          </Field>
          <Field label="Deadline" hint={isSub ? 'valgfrit, fx om 2-4 uger' : 'valgfrit'}>
            <input id="goal-date" type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
          </Field>
        </div>
        {isSub && !hasKids && roots.length > 0 && (
          <Field label="Hører under" hint="valgfrit">
            <select id="goal-parent" value={f.parentId} onChange={(e) => setF({ ...f, parentId: e.target.value })}>
              <option value="">Intet. Det står for sig selv</option>
              {roots.map((r) => (
                <option key={r.id} value={r.id}>{r.title}</option>
              ))}
            </select>
          </Field>
        )}
      </form>
    </Modal>
  )
}

function NotesTab({ clientId }: { clientId: string }) {
  const db = useDb()
  const notes = db.notes.filter((n) => n.clientId === clientId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const [text, setText] = useState('')
  const [shared, setShared] = useState(true)
  return (
    <div className="stack-lg">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          addNote(clientId, text, shared)
          setText('')
        }}
      >
        <Field label="Ny note">
          <textarea id="note-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Fx hvad I nåede i dag, og hvad kunden skal huske til næste gang" />
        </Field>
        <div className="row-between">
          <label className="check">
            <input id="note-shared" type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
            <span>Vis noten for kunden</span>
          </label>
          <button className="btn" disabled={!text.trim()}>
            Gem note
          </button>
        </div>
      </form>
      <section className="panel tight">
        {notes.length === 0 ? (
          <Empty>Ingen noter endnu.</Empty>
        ) : (
          <ul className="list">
            {notes.map((n) => (
              <li key={n.id} className="stack" style={{ gap: 8 }}>
                <div className="row-between">
                  <span className="small muted">{dateLong(n.createdAt)}</span>
                  {n.shared ? <span className="pill accent">Kunden kan se den</span> : <span className="pill">Kun for dig</span>}
                </div>
                <p className="pre">{n.text}</p>
                <div className="row">
                  <button className="btn ghost sm" onClick={() => toggleNoteShared(n.id)}>
                    {n.shared ? 'Skjul for kunden' : 'Vis for kunden'}
                  </button>
                  <ConfirmButton onConfirm={() => deleteNote(n.id)} confirmText="Slet note">
                    Slet
                  </ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function MeetingsTab({ clientId }: { clientId: string }) {
  const db = useDb()
  const toast = useToast()
  const [kind, setKind] = useState<BookingKind>('Træning')
  const [slot, setSlot] = useState<string | null>(null)
  const all = db.bookings.filter((b) => b.clientId === clientId).sort((a, b) => b.start.localeCompare(a.start))
  const now = Date.now()
  return (
    <div className="grid-2">
      <section className="panel tight">
        <div className="panel-head">
          <h3>Møder</h3>
        </div>
        {all.length === 0 ? (
          <Empty>Ingen møder endnu.</Empty>
        ) : (
          <ul className="list">
            {all.map((b) => {
              const past = new Date(b.start).getTime() < now
              return (
                <li key={b.id} className="row-between">
                  <span>
                    <b>{dayLong(b.start)}</b> <span className="mono small">kl. {time(b.start)}</span>
                    <span className="small muted" style={{ display: 'block' }}>{b.kind}{!!extraPrice(db, b) && `, ekstra møde til ${kr(extraPrice(db, b))}`}</span>
                    {b.note && <span className="booking-note">“{b.note}”</span>}
                  </span>
                  {b.status === 'aflyst' ? (
                    <span className="pill danger">Aflyst</span>
                  ) : past ? (
                    <span className="pill">Afholdt</span>
                  ) : (
                    <ConfirmButton onConfirm={() => (cancelBooking(b.id), toast('Mødet er aflyst'))} confirmText="Aflys mødet">
                      Aflys
                    </ConfirmButton>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <section className="panel stack">
        <h3>Book for kunden</h3>
        <div className="toggle-group">
          {(['Træning', 'Videokald', 'Opfølgning', 'Opstartsmøde'] as BookingKind[]).map((k) => (
            <button key={k} type="button" className="toggle" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
        <SlotPicker from={plusDays(0)} days={weeksAhead(db)} value={slot} onChange={setSlot} />
        <div>
          <button
            className="btn"
            disabled={!slot}
            onClick={() => {
              book(clientId, new Date(slot!), kind)
              setSlot(null)
              toast('Mødet er booket')
            }}
          >
            Book tiden
          </button>
        </div>
      </section>
    </div>
  )
}

function FeedbackBox({ logId, current, sentAt }: { logId: string; current: string; sentAt?: string }) {
  const toast = useToast()
  const [text, setText] = useState(current)
  const [edit, setEdit] = useState(!current)
  if (!edit)
    return (
      <div className="feedback">
        <div className="row-between">
          <span className="label">Din feedback{sentAt ? `, ${dateLong(sentAt)}` : ''}</span>
          <button className="btn quiet sm" onClick={() => setEdit(true)}>Ret</button>
        </div>
        <p className="pre">{current}</p>
      </div>
    )
  return (
    <form
      className="feedback stack"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        giveFeedback(logId, text)
        setEdit(false)
        toast('Feedback sendt til kunden')
      }}
    >
      <label className="field">
        <span>Feedback til kunden</span>
        <textarea id={`fb-${logId}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Fx flot arbejde, læg 2,5 kg på squat næste gang" />
      </label>
      <div className="row">
        {['Flot arbejde, fortsæt sådan', 'Læg lidt vægt på næste gang', 'Husk at gå langsomt ned'].map((q) => (
          <button key={q} type="button" className="toggle" onClick={() => setText(text ? `${text} ${q}.` : `${q}.`)}>
            {q}
          </button>
        ))}
      </div>
      <div>
        <button className="btn" disabled={!text.trim()}>
          <Icon name="arrow-right" size={16} />
          Send feedback
        </button>
      </div>
    </form>
  )
}

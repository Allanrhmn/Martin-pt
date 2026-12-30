import React, { useEffect, useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { activeProgram, freeSlots, billing, isPaid, kr, per, extraPrice, meetingPricing, openCall, priceFor, quoteMeeting, refreshSubscriptions, book, deleteMyAccount, cancelBooking, exerciseMap, startFreeWorkout, markFeedbackRead, startWorkout, unreadFeedback, unreadForClient, upcoming } from '../../data/api'
import type { BookingKind, Db, Exercise, Profile } from '../../data/types'
import { site } from '../../config'
import { PageHead, Shell, type NavItem } from '../../components/Shell'
import type { SearchItem, Shortcut } from '../../components/TabBar'
import { ActivityRings, Avatar, ConfirmButton, CopyText, Empty, LoadButton, Modal, PlateBar, useToast } from '../../components/ui'
import { PushCard } from '../../components/PushCard'
import { PhotoEditor } from '../../components/ProfilePhoto'
import { Icon } from '../../components/icons'
import { VolumeChart, ChatThread, GoalTree, NutritionView, ProgramView, VideoCallButton, goalOrder, isShortGoal, plusDays, weeksAhead } from '../../components/shared'
import { dateLong, dayLong, relative, startOfDay, time, duration } from '../../lib/util'
import { BAR_KG, estimatedMinutes, fmtKg, isBarbell, lastSetsForExercise, personalRecords, weekStreak, weeklyVolume } from '../../lib/training'
import { bg, dayPhoto, photos } from '../../lib/images'
import { Workout } from './Workout'
import { ExerciseArt, ExerciseInfo } from '../../components/exercise'
import { MonthCalendar, ProgressCard, ScheduleItem, StatTile } from '../../components/Dashboard'
import { SlotPicker } from '../../components/Booking'

export function ClientApp({ me }: { me: Profile }) {
  const db = useDb()
  const { parts, nav } = useRouter()
  const start = useStart(me)
  const [exercise, setExercise] = useState<Exercise | null>(null)
  const section = parts[1] ?? ''
  const nxt = nextDay(db, me.id)
  const draft = db.logs.find((l) => l.clientId === me.id && !l.finishedAt)
  const to = (path: string) => () => nav(`kunde/${path}`)
  const free: Shortcut = { label: 'Frit pas', icon: 'plus', run: () => nav(`kunde/pas/${startFreeWorkout(me.id)}`) }
  const train: Shortcut[] = draft
    ? [{ label: 'Fortsæt pas', icon: 'play', run: to(`pas/${draft.id}`) }]
    : [...(nxt ? [{ label: `Start ${nxt.day.name}`, icon: 'play', run: () => start(nxt.prog.id, nxt.day.id) }] : []), free]
  const items: NavItem[] = [
    { path: '', label: 'Hjem', icon: 'home', primary: true, group: 'Træning', shortcuts: train },
    { path: 'program', label: 'Program', icon: 'dumbbell', primary: true, group: 'Træning', shortcuts: [
      { label: 'Historik', icon: 'chart', run: to('historik') },
      { label: 'Rekorder', icon: 'trophy', run: to('rekorder') },
      { label: 'Mål', icon: 'target', run: to('maal') },
    ] },
    { path: 'historik', label: 'Historik', icon: 'chart', count: unreadFeedback(db, me.id), group: 'Træning' },
    { path: 'rekorder', label: 'Rekorder', icon: 'trophy', group: 'Træning' },
    { path: 'kost', label: 'Kost', icon: 'food', group: 'Træning' },
    { path: 'maal', label: 'Mål', icon: 'target', group: 'Træning' },
    { path: 'book', label: 'Book', icon: 'calendar', primary: true, group: `Med ${site.trainerName}`, shortcuts: [
      { label: `Skriv til ${site.trainerName}`, icon: 'chat', run: to('beskeder') },
      { label: `Noter fra ${site.trainerName}`, icon: 'note', run: to('noter') },
    ] },
    { path: 'beskeder', label: 'Beskeder', icon: 'chat', count: unreadForClient(db, me.id), primary: true, group: `Med ${site.trainerName}`, shortcuts: [
      { label: 'Book en tid', icon: 'calendar', run: to('book') },
      { label: 'Kontakt', icon: 'mail', run: to('kontakt') },
    ] },
    { path: 'noter', label: 'Noter', icon: 'note', group: `Med ${site.trainerName}` },
    { path: 'kontakt', label: 'Kontakt', icon: 'mail', group: 'Konto' },
  ]
  if (db.pricing.paymentsEnabled || db.subscriptions.some((s) => s.clientId === me.id)) items.splice(items.length - 1, 0, { path: 'betaling', label: 'Betaling', icon: 'card', group: 'Konto' })
  const search = (): SearchItem[] => [
    ...train.map((t) => ({ ...t, sub: 'Træning' })),
    ...(activeProgram(db, me.id)?.days ?? []).map((d) => ({ label: d.name, sub: `Dit program, ${d.items.length} øvelser`, icon: 'dumbbell', run: to('program') })),
    ...db.exercises.map((e) => ({ label: e.name, sub: `Øvelse, ${(e.muscle ?? e.group).toLowerCase()}`, icon: 'dumbbell', run: () => setExercise(e) })),
    ...db.logs
      .filter((l) => l.clientId === me.id && l.finishedAt)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 30)
      .map((l) => ({ label: l.dayName, sub: `Trænet ${dateLong(l.startedAt)}`, icon: 'chart', run: to('historik') })),
  ]
  return (
    <Shell me={me} items={items} base="kunde" stage={section === ''} search={search} noSwipe={section === 'pas'}>
      {exercise && (
        <Modal title={exercise.name} onClose={() => setExercise(null)} wide>
          <ExerciseInfo ex={exercise} />
        </Modal>
      )}
      {section === '' && <Overview me={me} />}
      {section === 'program' && <MyProgram me={me} />}
      {section === 'pas' && parts[2] && <Workout me={me} logId={parts[2]} />}
      {section === 'kost' && <MyNutrition me={me} />}
      {section === 'historik' && <History me={me} />}
      {section === 'rekorder' && <Records me={me} />}
      {section === 'maal' && <MyGoals me={me} />}
      {section === 'noter' && <MyNotes me={me} />}
      {section === 'book' && <Booking me={me} />}
      {section === 'betaling' && <Payment me={me} />}
      {section === 'beskeder' && (
        <>
          <PushCard compact />
          <section className="panel tight chat-page">
            <ChatThread
              clientId={me.id}
              me="client"
              placeholder={`Skriv til ${site.trainerName}`}
              title={
                <span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
                  <Avatar name={site.trainerName} photo={db.trainer.photo} />
                  <span>
                    <b style={{ display: 'block' }}>{site.trainerName}</b>
                    <span className="small muted">{db.trainer.title}</span>
                  </span>
                </span>
              }
            />
          </section>
        </>
      )}
      {section === 'kontakt' && <Contact me={me} />}
    </Shell>
  )
}

/** Næste dag i programmet: dagen efter den sidst loggede */
function nextDay(db: Db, clientId: string) {
  const prog = activeProgram(db, clientId)
  if (!prog || !prog.days.length) return null
  const last = db.logs.filter((l) => l.clientId === clientId && l.finishedAt && l.programId === prog.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
  const i = last ? prog.days.findIndex((d) => d.id === last.dayId) : -1
  return { prog, day: prog.days[(i + 1) % prog.days.length]! }
}

function useStart(me: Profile) {
  const { nav } = useRouter()
  return (programId: string, dayId: string) => nav(`kunde/pas/${startWorkout(me.id, programId, dayId)}`)
}

function Overview({ me }: { me: Profile }) {
  const db = useDb()
  const { nav } = useRouter()
  const start = useStart(me)
  const nxt = nextDay(db, me.id)
  const meeting = upcoming(db, me.id)[0]
  const draft = db.logs.find((l) => l.clientId === me.id && !l.finishedAt)
  const unread = unreadForClient(db, me.id)
  const note = db.notes.filter((n) => n.clientId === me.id && n.shared).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const allGoals = db.goals.filter((g) => g.clientId === me.id)
  const goalIds = new Set(allGoals.map((g) => g.id))
  // Kortsigtede mål først, så kunden ser det næste skridt
  const goals = [
    ...allGoals.filter((g) => !g.done && isShortGoal(g, goalIds)).sort(goalOrder),
    ...allGoals.filter((g) => !g.done && !isShortGoal(g, goalIds)).sort(goalOrder),
  ]
  const done = db.logs.filter((l) => l.clientId === me.id && l.finishedAt)
  const streak = weekStreak(db.logs, me.id)
  const lastFb = done.filter((l) => l.feedback).sort((a, b) => b.feedback!.createdAt.localeCompare(a.feedback!.createdAt))[0]
  const weekStart = startOfDay(new Date())
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
  const thisWeek = done.filter((l) => new Date(l.startedAt) >= weekStart).length
  const target = db.intakes.find((i) => i.clientId === me.id)?.daysPerWeek ?? nxt?.prog.days.length ?? 2
  const intake = db.intakes.find((i) => i.clientId === me.id)
  const week = weeklyVolume(db.logs, me.id, 1)[0]!
  const minutesGoal = target * (intake?.sessionMinutes ?? 60)
  const records = personalRecords(db.logs, me.id).length
  const meetings = upcoming(db, me.id)
  const rootGoals = goals.filter((g) => !isShortGoal(g, goalIds))
  const shortGoals = goals.filter((g) => isShortGoal(g, goalIds))
  const goalCards = [...shortGoals.slice(0, 2), ...rootGoals.slice(0, 2)].slice(0, 3)
  // Første stangløft i næste pas, så kunden ved, hvad der skal på stangen
  const exs = exerciseMap(db)
  const firstLift = nxt?.day.items
    .map((it) => ({ ex: exs.get(it.exerciseId), weight: lastSetsForExercise(db.logs, me.id, it.exerciseId, draft?.id ?? '')[0]?.weight }))
    .find((x) => isBarbell(x.ex) && x.weight != null && x.weight >= BAR_KG)
  return (
    <div className="dash has-stage">
      <section className="stage">
        <div className="stage-bg" style={bg(nxt ? dayPhoto(nxt.day.name, nxt.prog.days.indexOf(nxt.day)) : photos.signup)} aria-hidden="true" />
        <header className="stage-top">
          <h1>{dayLong(new Date())}</h1>
          {unread > 0 && (
            <button className="btn photo-glass sm" onClick={() => nav('kunde/beskeder')}>
              <Icon name="chat" size={16} />
              {unread === 1 ? '1 ny besked' : `${unread} nye beskeder`}
            </button>
          )}
        </header>
        {nxt ? (
          <div className="stage-body">
            <div>
              <p className="hero-kicker">{draft ? 'Pas i gang' : 'Næste pas'}</p>
              <h2>{draft ? draft.dayName : nxt.day.name}</h2>
              <p className="hero-meta">{nxt.prog.name.split(',')[0]}, {nxt.day.items.length} øvelser, ca. {duration(estimatedMinutes(nxt.day))}</p>
            </div>
            {firstLift && !draft && (
              <div className="hero-bar">
                <p className="hero-meta">{firstLift.ex!.name}, {fmtKg(firstLift.weight!)} sidste gang</p>
                <PlateBar total={firstLift.weight!} />
              </div>
            )}
            <div className="stage-actions">
              {draft ? (
                <button className="btn lg" onClick={() => nav(`kunde/pas/${draft.id}`)}>
                  <Icon name="play" size={18} />
                  Fortsæt pas
                </button>
              ) : (
                <>
                  <button className="btn lg" onClick={() => start(nxt.prog.id, nxt.day.id)}>
                    <Icon name="play" size={18} />
                    Start pas
                  </button>
                  <button className="btn lg photo-glass" onClick={() => nav(`kunde/pas/${startFreeWorkout(me.id)}`)}>
                    <Icon name="plus" size={18} />
                    Frit pas
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="stage-body">
            <div>
              <h2>{meeting ? 'Dit program er på vej' : 'Book dit opstartsmøde'}</h2>
              {meeting && <p className="hero-meta">{`${meeting.kind} ${relative(meeting.start)}`}</p>}
            </div>
            <div className="stage-actions">
              {!meeting && (
                <button className="btn lg" onClick={() => nav('kunde/book')}>
                  <Icon name="calendar" size={18} />
                  Book tid
                </button>
              )}
              <button className={`btn lg ${meeting ? '' : 'photo-glass'}`} onClick={() => nav(`kunde/pas/${startFreeWorkout(me.id)}`)}>
                <Icon name="plus" size={18} />
                Frit pas
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="dash-grid">
        <div className="dash-main">
          <div className="dash-sec">
            <div className="dash-h">
              <h2>Din uge</h2>
              {thisWeek >= target && <span className="pill ok">Ugens mål er nået</span>}
            </div>
            <div className="week-widgets">
              <section className="panel week-widget">
                <button type="button" className="week-rings" onClick={() => nav('kunde/historik')}>
                  <ActivityRings size={112} rings={[{ value: thisWeek, max: target, color: 'var(--ring-1)' }, { value: week.minutes, max: minutesGoal, color: 'var(--ring-2)' }]} />
                  <span className="ring-keys">
                    <span style={{ ['--c' as string]: 'var(--ring-1)' }}>
                      <span className="small muted">Pas</span>
                      <b>{thisWeek} af {target}</b>
                    </span>
                    <span style={{ ['--c' as string]: 'var(--ring-2)' }}>
                      <span className="small muted">Minutter</span>
                      <b>{week.minutes} af {minutesGoal}</b>
                    </span>
                  </span>
                </button>
                <WeekStrip start={weekStart} trained={done.map((l) => l.startedAt)} booked={meetings.map((b) => b.start)} />
              </section>
              <StatTile tint="butter" icon="flame" label={streak === 1 ? 'Uge i træk' : 'Uger i træk'} value={streak} onClick={() => nav('kunde/historik')} />
              <StatTile tint="lilac" icon="trophy" label={records === 1 ? 'Rekord' : 'Rekorder'} value={records} onClick={() => nav('kunde/rekorder')} />
            </div>
          </div>

          {goalCards.length > 0 && (
            <div className="dash-sec">
              <div className="dash-h">
                <h2>Dine mål</h2>
                <button className="btn quiet sm" onClick={() => nav('kunde/maal')}>
                  Alle mål
                </button>
              </div>
              <div className="goal-rows">
                {goalCards.map((g) => {
                  const kids = allGoals.filter((k) => k.parentId === g.id)
                  const meta = [isShortGoal(g, goalIds) ? 'Kortsigtet' : 'Langsigtet', g.deadline && `senest ${dateLong(g.deadline)}`, kids.length > 0 && `${kids.filter((k) => k.done).length} af ${kids.length} delmål nået`].filter(Boolean).join(', ')
                  return (
                    <ProgressCard
                      key={g.id}
                      title={g.title}
                      meta={meta}
                      value={kids.length ? kids.filter((k) => k.done).length : undefined}
                      max={kids.length || undefined}
                      onClick={() => nav('kunde/maal')}
                    />
                  )
                })}
              </div>
            </div>
          )}

          {lastFb && (
            <section className="panel feedback-card stack">
              <div className="row" style={{ gap: 10 }}>
                <Avatar name={site.trainerName} photo={db.trainer.photo} />
                <div className="grow">
                  <b style={{ display: 'block' }}>Feedback fra {site.trainerName}</b>
                  <span className="small muted">På {lastFb.dayName}, {dateLong(lastFb.feedback!.createdAt)}</span>
                </div>
                {!lastFb.feedback!.read && <span className="pill solid">Ny</span>}
              </div>
              <p className="pre">{lastFb.feedback!.text}</p>
              <div>
                <button className="btn quiet sm" onClick={() => nav('kunde/historik')}>
                  Se alle dine pas
                </button>
              </div>
            </section>
          )}

          {note && (
            <section className="panel stack">
              <div className="row-between">
                <h3>Seneste note</h3>
                <span className="small muted">{dateLong(note.createdAt)}</span>
              </div>
              <p className="pre">{note.text}</p>
              <div>
                <button className="btn quiet sm" onClick={() => nav('kunde/noter')}>
                  Alle noter
                </button>
              </div>
            </section>
          )}
        </div>

        <aside className="dash-side">
          <MonthCalendar done={done.map((l) => l.startedAt)} booked={meetings.map((b) => b.start)} />
          <div className="row-group">
            {meetings.slice(0, 3).map((b) => (
              <ScheduleItem key={b.id} tint="sand" icon={b.kind === 'Videokald' ? 'video' : 'calendar'} title={b.kind} sub={`${dayLong(b.start)} kl. ${time(b.start)}`} onClick={() => nav('kunde/book')} />
            ))}
            {nxt && <ScheduleItem tint="sage" icon="dumbbell" title={`Næste pas: ${nxt.day.name}`} sub={`${nxt.day.items.length} øvelser, ca. ${duration(estimatedMinutes(nxt.day))}`} onClick={() => start(nxt.prog.id, nxt.day.id)} />}
            {meetings.length === 0 && <ScheduleItem tint="sand" icon="calendar" title="Book en tid" sub={`Videokald eller møde med ${site.trainerName}`} onClick={() => nav('kunde/book')} />}
          </div>
        </aside>
      </div>
    </div>
  )
}

function MyProgram({ me }: { me: Profile }) {
  const db = useDb()
  const start = useStart(me)
  const { nav } = useRouter()
  const prog = activeProgram(db, me.id)
  const [open, setOpen] = useState<string | null>(null)
  if (!prog)
    return (
      <>
        <PageHead title="Program" />
        <Empty icon="dumbbell">
          Dit program er på vej.
          <button className="btn ghost" onClick={() => nav(`kunde/pas/${startFreeWorkout(me.id)}`)}>
            <Icon name="plus" size={18} />
            Start et frit pas
          </button>
        </Empty>
      </>
    )
  const sel = prog.days.find((d) => d.id === open) ?? prog.days[0]!
  return (
    <>
      <PageHead
        title={prog.name}
        sub={`${prog.weeks} uger, ${prog.days.length} træningsdage`}
        actions={
          <button className="btn ghost" onClick={() => nav(`kunde/pas/${startFreeWorkout(me.id)}`)}>
            <Icon name="plus" size={18} />
            Frit pas
          </button>
        }
      />
      <div className="stack-lg">
        <div className="day-grid">
          {prog.days.map((d, i) => (
            <button key={d.id} className="day-tile" style={bg(dayPhoto(d.name, i))} aria-pressed={sel.id === d.id} onClick={() => setOpen(d.id)}>
              <h3>{d.name}</h3>
              <span className="small">{d.items.length} øvelser</span>
            </button>
          ))}
        </div>
        <ProgramView
          program={{ ...prog, days: [sel] }}
          db={db}
          dayImage={() => dayPhoto(sel.name, prog.days.indexOf(sel))}
          action={() => (
            <button className="btn" onClick={() => start(prog.id, sel.id)}>
              <Icon name="play" size={16} />
              Start pas
            </button>
          )}
        />
      </div>
    </>
  )
}

function MyNutrition({ me }: { me: Profile }) {
  const db = useDb()
  const { nav } = useRouter()
  const plan = db.nutrition.find((n) => n.clientId === me.id && !n.draft)
  return (
    <>
      <PageHead title="Kostvejledning" />
      {plan ? (
        <>
          <div className="food-banner" style={bg(photos.food[1]!)} role="img" aria-label="Skål med grøntsager, kikærter og avocado" />
          <NutritionView plan={plan} />
        </>
      ) : (
        <div className="empty-help">
          <div>
            <b>Ingen kostvejledning endnu</b>
            <p className="small muted">Den kommer her, når {site.trainerName} har lavet den til dig.</p>
          </div>
          <button className="btn ghost" onClick={() => nav('kunde/beskeder')}>Spørg {site.trainerName}</button>
        </div>
      )}
    </>
  )
}

function Payment({ me }: { me: Profile }) {
  const db = useDb()
  const sub = db.subscriptions.find((s) => s.clientId === me.id)
  const intake = db.intakes.find((i) => i.clientId === me.id)
  const chosenId = intake?.packageId
  const pkgs = db.pricing.packages
    .filter((p) => p.active && p.name && p.price)
    .sort((a, b) => Number(b.id === chosenId) - Number(a.id === chosenId))
  const manualPaid = !!intake?.manualPaidUntil && isPaid(undefined, intake.manualPaidUntil)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const back = new URLSearchParams(location.search).get('status') === 'ok'
  const paid = isPaid(sub)
  const failed = !!sub && ['past_due', 'unpaid', 'incomplete'].includes(sub.status)
  const recurring = !!sub && sub.mode === 'subscription' && ['active', 'trialing', 'past_due', 'unpaid'].includes(sub.status)

  // Stripe melder betalingen et øjeblik efter, at kunden er sendt tilbage
  useEffect(() => {
    if (!back || paid) return
    const t = window.setInterval(() => void refreshSubscriptions(), 2500)
    const stop = window.setTimeout(() => window.clearInterval(t), 30000)
    return () => (window.clearInterval(t), window.clearTimeout(stop))
  }, [back, paid])

  async function go(key: string, body: Record<string, unknown>) {
    setBusy(key)
    setErr('')
    const r = await billing(body)
    if (r.ok) location.href = r.data.url
    else (setErr(r.error), setBusy(null))
  }

  return (
    <>
      <PageHead title="Betaling" />
      <div className="stack-lg">
        {back && !paid && <p className="notice info"><Icon name="clock" size={20} className="ico" /><span>Tak. Vi venter på besked fra betalingen. Det tager normalt kun et øjeblik.</span></p>}
        {err && <p className="notice"><Icon name="alert" size={20} className="ico" /><span>{err}</span></p>}

        {manualPaid && !paid && (
          <section className="panel stack">
            <div className="row-between">
              <h2 style={{ margin: 0 }}>{db.pricing.packages.find((p) => p.id === chosenId)?.name ?? 'Betalt'}</h2>
              <span className="pill ok">Betalt</span>
            </div>
            <p className="muted">Betalt til og med {dateLong(intake!.manualPaidUntil!)}.</p>
          </section>
        )}
        {sub && (paid || failed) && (
          <section className="panel stack">
            <div className="row-between">
              <div>
                <span className="small muted">{sub.mode === 'subscription' ? 'Abonnement' : 'Betalt'}</span>
                <h2 style={{ margin: '2px 0 0' }}>{sub.packageName ?? 'Din pakke'}</h2>
              </div>
              <span className={`pill ${paid ? 'ok' : 'danger'}`}>{paid ? 'Betalt' : 'Betaling fejlet'}</span>
            </div>
            <p className="muted">
              {sub.amount != null && `${kr(sub.amount / 100)}${sub.mode === 'subscription' ? ' om måneden' : ''}. `}
              {failed
                ? 'Den seneste betaling gik ikke igennem. Tjek dit kort.'
                : sub.currentPeriodEnd &&
                  (sub.mode === 'subscription' && !sub.cancelAtPeriodEnd
                    ? `Næste betaling ${dateLong(sub.currentPeriodEnd)}.`
                    : `Betalt til og med ${dateLong(sub.currentPeriodEnd)}.`)}
            </p>
            {sub.hasCustomer && (recurring || sub.mode === 'payment') && (
              <div>
                <LoadButton className="btn ghost" disabled={!!busy} loading={busy === 'portal'} onClick={() => go('portal', { action: 'portal' })}>
                  {recurring ? 'Skift kort eller opsig' : 'Se kvitteringer'}
                </LoadButton>
              </div>
            )}
          </section>
        )}

        {!recurring && db.pricing.paymentsEnabled && (
          pkgs.length === 0 ? (
            <Empty icon="card">{site.trainerName} har ikke lagt priser ind endnu.</Empty>
          ) : (
            <div className="price-grid">
              {pkgs.map((p) => (
                <article key={p.id} className={`price-card glass${p.id === chosenId ? ' chosen' : ''}`}>
                  {p.id === chosenId && <span className="pill ok" style={{ alignSelf: 'flex-start' }}>Valgt til dig</span>}
                  <h3>{p.name}</h3>
                  <p className="price"><b>{kr(p.price!)}</b> <span className="muted">{per(p)}</span></p>
                  {p.description && <p className="muted">{p.description}</p>}
                  {p.features.length > 0 && (
                    <ul className="checks">
                      {p.features.map((x) => (
                        <li key={x}><Icon name="check" size={16} /><span>{x}</span></li>
                      ))}
                    </ul>
                  )}
                  {p.billing === 'once' ? (
                    <div className="stack" style={{ gap: 8, marginTop: 'auto' }}>
                      <LoadButton className="btn" disabled={!!busy} loading={busy === `once-${p.id}`} loadingText="Åbner betaling" onClick={() => go(`once-${p.id}`, { action: 'checkout', packageId: p.id, mode: 'once' })}>
                        {`Betal ${kr(p.price!)}`}
                      </LoadButton>
                    </div>
                  ) : (
                  <div className="stack" style={{ gap: 8, marginTop: 'auto' }}>
                    <LoadButton className="btn" disabled={!!busy} loading={busy === `sub-${p.id}`} loadingText="Åbner betaling" onClick={() => go(`sub-${p.id}`, { action: 'checkout', packageId: p.id, mode: 'subscription' })}>
                      Betal hver måned
                    </LoadButton>
                    <LoadButton className="btn ghost" disabled={!!busy} loading={busy === `once-${p.id}`} loadingText="Åbner betaling" onClick={() => go(`once-${p.id}`, { action: 'checkout', packageId: p.id, mode: 'once' })}>
                      {paid ? 'Betal én måned mere' : 'Betal én måned'}
                    </LoadButton>
                  </div>
                  )}
                </article>
              ))}
            </div>
          )
        )}

        {db.pricing.paymentsEnabled && !recurring && pkgs.length > 0 && (
          <p className="small muted" style={{ maxWidth: '62ch' }}>
            {pkgs.some((p) => p.billing !== 'once') && 'Hver måned trækkes automatisk fra dit kort, indtil du opsiger. Én måned kan betales med kort eller MobilePay.'}
            {pkgs.some((p) => p.billing === 'once') && ' Et forløb betales én gang med kort eller MobilePay.'} Betalingen foregår hos Stripe, og vi ser aldrig dine kortoplysninger. Læs <a href="/betingelser" target="_blank" rel="noreferrer">handelsbetingelserne</a>.
          </p>
        )}
      </div>
    </>
  )
}

/** Mandag til søndag med flueben på dage med træning */
function WeekStrip({ start, trained, booked }: { start: Date; trained: string[]; booked: string[] }) {
  const key = (d: Date) => startOfDay(d).getTime()
  const t = new Set(trained.map((x) => key(new Date(x))))
  const b = new Set(booked.map((x) => key(new Date(x))))
  const today = key(new Date())
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(d.getDate() + i)
    return d
  })
  return (
    <ol className="week-strip" aria-label="Denne uge">
      {days.map((d) => {
        const k = key(d)
        const name = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'][(d.getDay() + 6) % 7]
        return (
          <li key={k} className={[t.has(k) && 'trained', k === today && 'today', k > today && 'future'].filter(Boolean).join(' ')}>
            <span className="ws-day">{name}</span>
            <span className="ws-dot" aria-label={t.has(k) ? 'Træning' : b.has(k) ? 'Møde' : 'Ingen træning'}>
              {t.has(k) ? <Icon name="check" size={16} /> : b.has(k) ? <Icon name="calendar" size={14} /> : d.getDate()}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function MyGoals({ me }: { me: Profile }) {
  const db = useDb()
  const goals = db.goals.filter((g) => g.clientId === me.id)
  return (
    <>
      <PageHead title="Mål" />
      {goals.length === 0 ? (
        <section className="panel tight">
          <Empty>Ingen mål endnu.</Empty>
        </section>
      ) : (
        <GoalTree goals={goals} />
      )}
    </>
  )
}

function MyNotes({ me }: { me: Profile }) {
  const db = useDb()
  const notes = db.notes.filter((n) => n.clientId === me.id && n.shared).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <>
      <PageHead title={`Noter fra ${site.trainerName}`} />
      <section className="panel tight">
        {notes.length === 0 ? (
          <Empty>Ingen noter endnu.</Empty>
        ) : (
          <ul className="list">
            {notes.map((n) => (
              <li key={n.id} className="stack" style={{ gap: 4 }}>
                <span className="small muted">{dateLong(n.createdAt)}</span>
                <p className="pre">{n.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

const KIND_INFO: Record<BookingKind, [string, string]> = {
  Træning: ['dumbbell', 'Træn sammen med Martin'],
  Videokald: ['video', 'Kort snak over video'],
  Opfølgning: ['chart', 'Gennemgå fremskridt og plan'],
  Opstartsmøde: ['user', 'Første møde og dit program'],
}

function Booking({ me }: { me: Profile }) {
  const db = useDb()
  const toast = useToast()
  const { nav } = useRouter()
  const hasProgram = !!activeProgram(db, me.id)
  const hadStart = db.bookings.some((b) => b.clientId === me.id && b.kind === 'Opstartsmøde' && b.status === 'booket')
  const [kind, setKind] = useState<BookingKind>(hadStart || hasProgram ? 'Træning' : 'Opstartsmøde')
  const [slot, setSlot] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [justBooked, setJustBooked] = useState<string | null>(null)
  const mine = upcoming(db, me.id)
  const nextCall = mine.find((b) => b.kind === 'Videokald')
  const lateLimit = Date.now() + 24 * 3600000
  const days = weeksAhead(db)
  const hasSlots = freeSlots(db, plusDays(0), days).length > 0
  useEffect(() => setSlot(null), [kind])
  const meet = meetingPricing(db)
  const mins = db.settings.slotMinutes
  const price = slot ? quoteMeeting(db, me.id, new Date(slot), kind) : 0
  const inCall = !!openCall(db, me.id)
  return (
    <>
      <PageHead title="Book tid" sub="Du kan aflyse indtil 24 timer før" />
      {!!meet.hourRate && (
        <p className="meet-terms">
          {meet.includedPerMonth === 0 ? 'Et møde' : meet.includedPerMonth === 1 ? 'Ét møde om måneden er med i dit forløb. Et ekstra møde' : `${meet.includedPerMonth} møder om måneden er med i dit forløb. Et ekstra møde`} på {mins === 60 ? 'en time' : `${mins} minutter`} koster {kr(priceFor(meet.hourRate, mins))}
        </p>
      )}
      <div className="book-grid">
        <div className="stack-lg" style={{ minWidth: 0 }}>
          <section className="book-step">
            <h2 className="step-h"><span className="step-n">1</span>Hvad vil du booke?</h2>
            <div className="kind-grid" role="radiogroup" aria-label="Type">
              {(['Træning', 'Videokald', 'Opfølgning', 'Opstartsmøde'] as BookingKind[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} className="kind-card" onClick={() => setKind(k)}>
                  <span className="kind-ico"><Icon name={KIND_INFO[k][0]} size={20} /></span>
                  <b>{k}</b>
                  <span className="small">{KIND_INFO[k][1].replace('Martin', site.trainerName)}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="book-step">
            <h2 className="step-h"><span className="step-n">2</span>Vælg en dag og en tid</h2>
            {hasSlots ? (
              <SlotPicker from={plusDays(0)} days={days} value={slot} onChange={setSlot} booked={mine.map((b) => b.start)} />
            ) : (
              <div className="empty-help">
                <Icon name="calendar" size={24} />
                <div>
                  <b>Ingen ledige tider lige nu</b>
                  <p className="small muted">{site.trainerName}s kalender er fuld de næste {Math.round(days / 7)} uger. Skriv til {site.trainerName}, så finder I en tid sammen.</p>
                </div>
                <button className="btn" onClick={() => nav('kunde/beskeder')}>
                  <Icon name="chat" size={18} />
                  Skriv til {site.trainerName}
                </button>
              </div>
            )}
          </section>
          {hasSlots && (
            <section className="book-step">
              <h2 className="step-h"><span className="step-n">3</span>Bekræft</h2>
              <div className="panel stack book-confirm">
                <div className="book-sum">
                  <span className="kind-ico"><Icon name={KIND_INFO[kind][0]} size={20} /></span>
                  <span>
                    <b>{kind}</b>
                    <span className="small muted" style={{ display: 'block' }}>{slot ? `${dayLong(slot)} kl. ${time(slot)}` : 'Intet tidspunkt valgt endnu'}</span>
                    {slot && kind !== 'Opstartsmøde' && !!meet.hourRate && (
                      <span className={`small ${price ? 'book-price' : 'muted'}`} style={{ display: 'block' }}>
                        {price ? `Ekstra møde, ${kr(price)} for ${duration(mins)}` : 'Med i dit forløb'}
                      </span>
                    )}
                  </span>
                </div>
                <label className="field narrow">
                  <span>Hvad vil du gerne tale om? <span className="hint">valgfri</span></span>
                  <textarea id="bk-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'Træning' ? 'Fx at du vil arbejde med squat-teknik' : 'Fx spørgsmål til kosten, eller at knæet driller'} />
                  <span className="hint">{site.trainerName} kan se det, før I mødes.</span>
                </label>
                <div className="row">
                  <button
                    className="btn lg"
                    disabled={!slot}
                    aria-describedby={!slot ? 'bk-missing' : undefined}
                    onClick={() => {
                      book(me.id, new Date(slot!), kind, note, price)
                      toast(`Booket: ${relative(slot!)}`)
                      setJustBooked(slot)
                      setSlot(null)
                      setNote('')
                    }}
                  >
                    {!slot ? 'Book tid' : price ? `Book mod betaling, ${kr(price)}` : `Book ${kind.toLowerCase()} ${relative(slot)}`}
                  </button>
                  {!!price && <span className="small muted">Du betaler ikke i appen nu. {site.trainerName} aftaler betalingen med dig.</span>}
                  {!slot && <span id="bk-missing" className="small muted">Vælg et tidspunkt ovenfor først.</span>}
                </div>
              </div>
            </section>
          )}
        </div>
        <aside className="stack">
          <h2 className="step-h">Dine bookinger</h2>
          {mine.length === 0 ? (
            <div className="empty-help small-empty">
              <Icon name="calendar" size={22} />
              <p className="small muted">Du har ingen kommende tider. Når du booker, står de her.</p>
            </div>
          ) : (
            mine.map((b) => {
              const late = new Date(b.start).getTime() < lateLimit
              return (
                <div key={b.id} className={`booking-card ${justBooked === b.start ? 'is-new' : ''}`}>
                  <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
                    <span className="kind-ico"><Icon name={KIND_INFO[b.kind]?.[0] ?? 'calendar'} size={20} /></span>
                    <span className="grow">
                      <b>{b.kind}</b>
                      <span className="small" style={{ display: 'block' }}>{dayLong(b.start)} kl. {time(b.start)}</span>
                      {!!extraPrice(db, b) && <span className="small" style={{ display: 'block' }}>Ekstra møde, {kr(extraPrice(db, b))}</span>}
                      {b.kind === 'Videokald' && !inCall && <span className="small muted" style={{ display: 'block' }}>{site.trainerName} ringer til dig.</span>}
                      {b.note && <span className="small muted" style={{ display: 'block' }}>{b.note}</span>}
                    </span>
                  </div>
                  <div className="row booking-actions">
                    {b.kind === 'Videokald' && b.id === nextCall?.id && <VideoCallButton clientId={me.id} me="client" className="btn sm" label="Deltag i videokald" />}
                    {late ? (
                      <span className="small muted">Under 24 timer til. Skriv til {site.trainerName} for at aflyse.</span>
                    ) : (
                      <ConfirmButton className="btn quiet sm" onConfirm={() => (cancelBooking(b.id), toast('Tiden er aflyst'))} confirmText="Ja, aflys tiden">
                        Aflys
                      </ConfirmButton>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </aside>
      </div>
    </>
  )
}

function Contact({ me }: { me: Profile }) {
  const db = useDb()
  const { nav } = useRouter()
  const toast = useToast()
  return (
    <>
      <PageHead title="Kontakt" />
      <section className="panel stack" style={{ marginBottom: 16 }}>
        <h3>Dit profilbillede</h3>
        <PhotoEditor who={me} note={`Kun du og ${site.trainerName} kan se det.`} />
      </section>
      <section className="panel stack">
        <div className="row" style={{ gap: 14 }}>
          <Avatar name={site.trainerName} photo={db.trainer.photo} size={64} />
          <div>
            <h3>{site.trainerName}</h3>
            <span className="small muted">{db.trainer.title}</span>
          </div>
        </div>
        <div className="row">
          <VideoCallButton clientId={me.id} me="client" className="btn" label="Deltag i videokald" />
          <button className="btn ghost" onClick={() => nav('kunde/book')}>
            <Icon name="calendar" size={18} />
            Book et møde
          </button>
        </div>
        <p className="label" style={{ marginTop: 8 }}>E-mail</p>
        <CopyText text={site.email} />
        {site.phone && (
          <>
            <p className="label" style={{ marginTop: 8 }}>Telefon</p>
            <span style={{ fontWeight: 600 }}>{site.phone}</span>
          </>
        )}
      </section>
      <div style={{ marginTop: 16 }}>
        <PushCard />
      </div>
      <section className="panel stack" style={{ marginTop: 16 }}>
        <h3>Dine data</h3>
        <p className="small muted">Sletning kan ikke fortrydes.</p>
        <div className="row">
          <button className="btn ghost sm" onClick={() => exportMyData(db, me)}>
            <Icon name="download" size={16} />
            Download mine data
          </button>
          <ConfirmButton onConfirm={async () => {
            const r = await deleteMyAccount()
            if (!r.ok) toast(r.error)
          }} confirmText="Tryk igen for at slette alt">
            Slet min profil
          </ConfirmButton>
        </div>
        <p className="small muted">
          Læs, hvordan dine data bliver brugt, i{' '}
          <a href="/privatliv" target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
            privatlivspolitikken
          </a>
          .
        </p>
      </section>
    </>
  )
}

function History({ me }: { me: Profile }) {
  const db = useDb()
  const { nav } = useRouter()
  const exs = exerciseMap(db)
  const logs = db.logs.filter((l) => l.clientId === me.id && l.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  // Husk hvilke pas havde ulæst feedback, før de markeres som læst
  const [fresh] = useState(() => new Set(logs.filter((l) => l.feedback && !l.feedback.read).map((l) => l.id)))
  useEffect(() => {
    markFeedbackRead(me.id)
  }, [me.id])
  return (
    <>
      <PageHead title="Historik" sub={logs.length ? `${logs.length} ${logs.length === 1 ? 'gennemført pas' : 'gennemførte pas'}` : undefined} />
      {logs.length === 0 ? (
        <div className="empty-help">
          <Icon name="chart" size={24} />
          <div>
            <b>Ingen pas endnu</b>
            <p className="small muted">Dine pas kommer her, når du har afsluttet det første.</p>
          </div>
          <button className="btn" onClick={() => nav('kunde')}>Gå til næste pas</button>
        </div>
      ) : (
        <ol className="timeline">
          {logs.map((l) => {
            const mins = l.finishedAt ? Math.round((new Date(l.finishedAt).getTime() - new Date(l.startedAt).getTime()) / 60000) : 0
            const ids = [...new Set(l.sets.map((x) => x.itemId))]
            const doneSets = l.sets.filter((x) => x.done).length
            return (
              <li key={l.id}>
                <details className="tl-card" open={fresh.has(l.id)}>
                  <summary>
                    <span className="tl-date">
                      <b>{new Date(l.startedAt).getDate()}.</b>
                      <span>{new Date(l.startedAt).toLocaleDateString('da-DK', { month: 'short' })}</span>
                    </span>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <b>{l.dayName}</b>
                      <span className="small muted" style={{ display: 'block' }}>{duration(mins)}, {doneSets} sæt, {ids.length} {ids.length === 1 ? 'øvelse' : 'øvelser'}</span>
                    </span>
                    {l.feedback ? (
                      <span className={`pill ${fresh.has(l.id) ? 'solid' : 'accent'}`}><Icon name="chat" size={13} />{fresh.has(l.id) ? 'Ny feedback' : 'Feedback'}</span>
                    ) : (
                      <span className="pill">Venter på feedback</span>
                    )}
                    <Icon name="chevron-right" size={18} className="tl-chev" />
                  </summary>
                  <div className="tl-body">
                    <ul className="tl-ex">
                      {ids.map((iid) => {
                        const sets = l.sets.filter((x) => x.itemId === iid && x.done)
                        const ex = exs.get(sets[0]?.exerciseId ?? '')
                        if (!ex || !sets.length) return null
                        return (
                          <li key={iid}>
                            <span>{ex.name}</span>
                            <span className="mono small">{sets.map((x) => (x.weight != null ? `${String(x.weight).replace('.', ',')}×${x.reps}` : `${x.reps}`)).join('  ')}</span>
                          </li>
                        )
                      })}
                    </ul>
                    {l.comment && <p className="small muted">Din kommentar: “{l.comment}”</p>}
                    {l.feedback && (
                      <div className="feedback stack" style={{ gap: 6 }}>
                        <span className="label">{site.trainerName} skrev {dateLong(l.feedback.createdAt)}</span>
                        <p className="pre">{l.feedback.text}</p>
                      </div>
                    )}
                  </div>
                </details>
              </li>
            )
          })}
        </ol>
      )}
    </>
  )
}

function Records({ me }: { me: Profile }) {
  const db = useDb()
  const { nav } = useRouter()
  const exs = exerciseMap(db)
  const recs = personalRecords(db.logs, me.id)
  const weeks = weeklyVolume(db.logs, me.id, 8)
  const activeWeeks = weeks.filter((w) => w.sessions > 0).length
  const done = db.logs.filter((l) => l.clientId === me.id && l.finishedAt)
  const totalKg = done.reduce((n, l) => n + l.sets.reduce((m, x) => m + (x.done && x.weight && x.reps ? x.weight * x.reps : 0), 0), 0)
  return (
    <>
      <PageHead title="Rekorder" sub="Dine bedste løft, og hvor meget du har trænet" />
      {done.length === 0 ? (
        <div className="empty-help">
          <Icon name="trophy" size={24} />
          <div>
            <b>Ingen rekorder endnu</b>
            <p className="small muted">Når du har logget vægt og gentagelser, vises dine bedste løft her.</p>
          </div>
          <button className="btn" onClick={() => nav('kunde')}>Gå til næste pas</button>
        </div>
      ) : (
        <div className="stack-lg">
          <div className="dash-tiles three">
            <StatTile tint="blush" icon="trophy" label="Rekorder" value={recs.length} />
            <StatTile tint="butter" icon="dumbbell" label="Løftet i alt" value={totalKg >= 1000 ? `${String(Math.round(totalKg / 100) / 10).replace('.', ',')} t` : `${totalKg} kg`} />
            <StatTile tint="sage" icon="check" label="Pas" value={done.length} />
          </div>
          <section className="panel stack">
            <div className="row-between">
              <h3>Løftet pr. uge</h3>
              <span className="small muted">Seneste 8 uger i kg</span>
            </div>
            {activeWeeks >= 2 ? (
              <VolumeChart weeks={weeks} />
            ) : (
              <p className="small muted">Du har trænet i {activeWeeks} {activeWeeks === 1 ? 'uge' : 'uger'} indtil nu. Udviklingen bliver synlig her, når du har trænet i mindst to forskellige uger.</p>
            )}
          </section>
          <section className="panel tight">
            <div className="panel-head">
              <h3>Bedste løft</h3>
              <span className="small muted">1RM = hvad du cirka kan løfte én gang</span>
            </div>
            {recs.length === 0 ? (
              <p className="small muted" style={{ padding: '0 20px 20px' }}>Ingen løft med vægt endnu.</p>
            ) : (
              <ul className="list">
                {recs.map((r) => {
                  const ex = exs.get(r.exerciseId)
                  return (
                    <li key={r.exerciseId} className="rec-row">
                      <ExerciseArt ex={ex} size={52} still />
                      <span className="grow" style={{ minWidth: 0 }}>
                        <b style={{ display: 'block' }}>{ex?.name ?? 'Slettet øvelse'}</b>
                        <span className="small muted">{relative(r.date).replace(/ kl\. .*/, '')}</span>
                      </span>
                      {isBarbell(ex) && r.weight != null && r.weight > BAR_KG && <PlateBar total={r.weight} />}
                      <span className="rec-val">
                        <b>{fmtKg(r.weight)} × {r.reps}</b>
                        <span className="small muted">1RM ca. {fmtKg(Math.round(r.e1rm * 2) / 2)}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          <div>
            <button className="btn ghost" onClick={() => nav('kunde/historik')}>
              <Icon name="chart" size={16} />
              Se alle dine pas
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/** GDPR: kunden kan hente alle sine data som én JSON-fil */
function exportMyData(db: Db, me: Profile) {
  const mine = <T extends { clientId?: string | null }>(xs: T[]) => xs.filter((x) => x.clientId === me.id)
  const data = {
    eksporteret: new Date().toISOString(),
    profil: me,
    tilmelding: mine(db.intakes),
    programmer: mine(db.programs),
    traeningslog: mine(db.logs),
    kost: mine(db.nutrition),
    maal: mine(db.goals),
    noter: mine(db.notes),
    bookinger: mine(db.bookings),
    beskeder: mine(db.messages),
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'mine-data-energizeme.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

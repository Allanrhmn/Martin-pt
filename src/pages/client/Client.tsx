import React, { useEffect, useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { activeProgram, book, deleteMyAccount, cancelBooking, exerciseMap, startFreeWorkout, markFeedbackRead, startWorkout, unreadFeedback, unreadForClient, upcoming } from '../../data/api'
import type { BookingKind, Db, Profile } from '../../data/types'
import { site } from '../../config'
import { PageHead, Shell } from '../../components/Shell'
import { ActivityRings, Avatar, ConfirmButton, CopyText, Empty, useToast } from '../../components/ui'
import { Icon } from '../../components/icons'
import { VolumeChart, ChatThread, GoalLine, NutritionView, ProgramView, SlotPicker, VideoCallButton, plusDays, weeksAhead } from '../../components/shared'
import { dateLong, dayLong, relative, startOfDay, time, duration } from '../../lib/util'
import { estimatedMinutes, fmtKg, personalRecords, weekStreak, weeklyVolume } from '../../lib/training'
import { bg, dayPhoto, photos } from '../../lib/images'
import { Workout } from './Workout'
import { ExerciseArt } from '../../components/exercise'

export function ClientApp({ me }: { me: Profile }) {
  const db = useDb()
  const { parts } = useRouter()
  const section = parts[1] ?? ''
  const items = [
    { path: '', label: 'Hjem', icon: 'home', primary: true },
    { path: 'program', label: 'Program', icon: 'dumbbell', primary: true },
    { path: 'book', label: 'Book', icon: 'calendar', primary: true },
    { path: 'beskeder', label: 'Beskeder', icon: 'chat', count: unreadForClient(db, me.id), primary: true },
    { path: 'historik', label: 'Historik', icon: 'chart', count: unreadFeedback(db, me.id) },
    { path: 'rekorder', label: 'Rekorder', icon: 'trophy' },
    { path: 'kost', label: 'Kost', icon: 'food' },
    { path: 'maal', label: 'Mål', icon: 'target' },
    { path: 'noter', label: 'Noter', icon: 'note' },
    { path: 'kontakt', label: 'Kontakt', icon: 'mail' },
  ]
  return (
    <Shell me={me} items={items} base="kunde">
      {section === '' && <Overview me={me} />}
      {section === 'program' && <MyProgram me={me} />}
      {section === 'pas' && parts[2] && <Workout me={me} logId={parts[2]} />}
      {section === 'kost' && <MyNutrition me={me} />}
      {section === 'historik' && <History me={me} />}
      {section === 'rekorder' && <Records me={me} />}
      {section === 'maal' && <MyGoals me={me} />}
      {section === 'noter' && <MyNotes me={me} />}
      {section === 'book' && <Booking me={me} />}
      {section === 'beskeder' && (
        <>
          <PageHead title="Beskeder" sub={`Skriv til ${site.trainerName}. Du får svar her.`} />
          <section className="panel tight">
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
  const goals = db.goals.filter((g) => g.clientId === me.id && !g.done)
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
  const avgSets = nxt ? Math.round(nxt.prog.days.reduce((n, d) => n + d.items.reduce((m, it) => m + it.sets, 0), 0) / nxt.prog.days.length) : 12
  const setsGoal = target * avgSets
  const hasNutrition = db.nutrition.some((n) => n.clientId === me.id)
  const steps: { title: string; text: string; icon: string; done: boolean; action?: { label: string; to: string } }[] = [
    { title: 'Profil oprettet', text: 'Dine svar er sendt til ' + site.trainerName + '.', icon: 'user', done: true },
    {
      title: 'Opstartsmøde',
      text: meeting ? `${meeting.kind} ${relative(meeting.start)}` : 'Vælg en tid, der passer dig.',
      icon: 'calendar',
      done: !!meeting,
      action: { label: 'Book', to: 'kunde/book' },
    },
    { title: 'Dit program', text: nxt ? 'Klar til dig.' : `${site.trainerName} laver det inden mødet.`, icon: 'dumbbell', done: !!nxt },
    { title: 'Kostvejledning', text: hasNutrition ? 'Ligger under Kost.' : 'Kommer efter opstartsmødet.', icon: 'food', done: hasNutrition },
  ]
  const quick = [
    { label: 'Program', icon: 'dumbbell', to: 'kunde/program' },
    { label: 'Kost', icon: 'food', to: 'kunde/kost' },
    { label: 'Book tid', icon: 'calendar', to: 'kunde/book' },
    { label: 'Beskeder', icon: 'chat', to: 'kunde/beskeder', count: unread },
  ]
  return (
    <>
      <div className="greet">
        <Avatar name={me.name} photo={me.photo} />
        <div className="grow">
          <p className="small muted">{dayLong(new Date())}</p>
          <h1>Hej {me.name.split(' ')[0]}</h1>
        </div>
        <button className="icon-btn" onClick={() => nav('kunde/beskeder')} aria-label={unread ? `${unread} nye beskeder` : 'Beskeder'} style={{ position: 'relative' }}>
          <Icon name="bell" />
          {unread > 0 && <span className="badge" style={{ position: 'absolute', top: -2, right: -2 }}>{unread}</span>}
        </button>
      </div>
      <div className="stack-lg">
        {draft && (
          <div className="notice info">
            <Icon name="play" size={18} />
            <span className="grow">Du har et påbegyndt pas: <b>{draft.dayName}</b></span>
            <button className="btn sm" onClick={() => nav(`kunde/pas/${draft.id}`)}>
              Fortsæt
            </button>
          </div>
        )}
        <div className="grid-2">
          {nxt ? (
            <section className="photo-card" style={bg(dayPhoto(nxt.day.name, nxt.prog.days.indexOf(nxt.day)))}>
              <div className="top-row">
                <span className="chip photo-glass">
                  <Icon name="dumbbell" size={16} />
                  Næste pas
                </span>
                <span className="chip photo-glass">{nxt.prog.name.split(',')[0]}</span>
              </div>
              <div className="photo-body">
                <h2>{nxt.day.name}</h2>
                <div className="chips">
                  <span className="chip photo-glass"><Icon name="dumbbell" size={16} />{nxt.day.items.length} øvelser</span>
                  <span className="chip photo-glass"><Icon name="clock" size={16} />ca. {duration(estimatedMinutes(nxt.day))}</span>
                </div>
                <div className="row">
                  <button className="btn lg" onClick={() => start(nxt.prog.id, nxt.day.id)}>
                    <Icon name="play" size={18} />
                    Start pas
                  </button>
                  <button className="btn lg photo-glass" onClick={() => nav(`kunde/pas/${startFreeWorkout(me.id)}`)}>
                    <Icon name="plus" size={18} />
                    Frit pas
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <section className="panel stack">
              <div className="row-between">
                <h3>Kom godt i gang</h3>
                <span className="pill accent">{steps.filter((x) => x.done).length} af {steps.length}</span>
              </div>
              <ul className="checklist">
                {steps.map((st) => (
                  <li key={st.title} className={st.done ? 'done' : ''}>
                    <span className="tick">{st.done ? <Icon name="check" size={16} /> : <Icon name={st.icon} size={16} />}</span>
                    <span className="grow">
                      <b className="ttl" style={{ display: 'block' }}>{st.title}</b>
                      <span className="small muted">{st.text}</span>
                    </span>
                    {st.action && !st.done && (
                      <button className="btn sm" onClick={() => nav(st.action!.to)}>
                        {st.action.label}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="panel stack">
            <div className="row-between">
              <h3>Denne uge</h3>
              {streak > 0 && (
                <span className="pill accent">
                  <Icon name="flame" size={14} />
                  {streak} {streak === 1 ? 'uge' : 'uger'} i træk
                </span>
              )}
            </div>
            <div className="week-card">
              <ActivityRings
                rings={[
                  { value: thisWeek, max: target, color: 'var(--ring-1)' },
                  { value: week.minutes, max: minutesGoal, color: 'var(--ring-2)' },
                  { value: week.sets, max: setsGoal, color: 'var(--ring-3)' },
                ]}
              />
              <div className="mini-stats">
                <div className="ring-legend" style={{ ['--c' as string]: 'var(--ring-1)' }}>
                  <span className="small muted">Pas</span>
                  <b>{thisWeek}/{target}</b>
                </div>
                <div className="ring-legend" style={{ ['--c' as string]: 'var(--ring-2)' }}>
                  <span className="small muted">Minutter</span>
                  <b>{week.minutes}/{minutesGoal}</b>
                </div>
                <div className="ring-legend" style={{ ['--c' as string]: 'var(--ring-3)' }}>
                  <span className="small muted">Sæt</span>
                  <b>{week.sets}/{setsGoal}</b>
                </div>
              </div>
            </div>
            <p className="small muted">
              {thisWeek >= target ? 'Ugens mål er nået. Godt gået.' : `${target - thisWeek} pas tilbage for at lukke ringene.`}
              {meeting ? ` Næste møde: ${relative(meeting.start)}.` : ''}
            </p>
          </section>
        </div>

        <div className="quick">
          {quick.map((q) => (
            <button key={q.to} onClick={() => nav(q.to)}>
              <span className="tile-ico accent"><Icon name={q.icon} /></span>
              {q.label}
              {!!q.count && <span className="badge">{q.count}</span>}
            </button>
          ))}
        </div>

        {lastFb && (
          <section className="feedback stack" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 10 }}>
              <Avatar name={site.trainerName} photo={db.trainer.photo} />
              <div className="grow">
                <b style={{ display: 'block' }}>Feedback fra {site.trainerName}</b>
                <span className="small muted">På {lastFb.dayName} · {dateLong(lastFb.feedback!.createdAt)}</span>
              </div>
              {!lastFb.feedback!.read && <span className="pill solid">Ny</span>}
            </div>
            <p className="pre">{lastFb.feedback!.text}</p>
            <div>
              <button className="btn quiet sm" onClick={() => nav('kunde/historik')}>
                Se alle dine pas
                <Icon name="arrow-right" size={16} />
              </button>
            </div>
          </section>
        )}

        {(note || goals.length > 0) && (
          <div className="grid-2">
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
                    <Icon name="arrow-right" size={16} />
                  </button>
                </div>
              </section>
            )}
            {goals.length > 0 && (
              <section className="panel tight">
                <div className="panel-head">
                  <h3>Dine mål</h3>
                  <button className="btn quiet sm" onClick={() => nav('kunde/maal')}>
                    Alle mål
                    <Icon name="arrow-right" size={16} />
                  </button>
                </div>
                <ul className="list">
                  {goals.slice(0, 3).map((g) => (
                    <li key={g.id}>
                      <GoalLine goal={g} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </>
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
          Du har ikke fået et program endnu. {site.trainerName} lægger det ind før jeres opstartsmøde.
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
        sub={`${prog.weeks} uger · ${prog.days.length} træningsdage`}
        actions={
          <button className="btn ghost" onClick={() => nav(`kunde/pas/${startFreeWorkout(me.id)}`)}>
            <Icon name="plus" size={18} />
            Frit pas
          </button>
        }
      />
      <div className="stack-lg">
        <div className="guide">
          <Icon name="play" size={18} />
          <span>Vælg en dag for at se øvelserne. Tryk på “Start pas”, når du står klar i centret, så logger du sæt for sæt.</span>
        </div>
        <div className="day-grid">
          {prog.days.map((d, i) => (
            <button key={d.id} className="day-tile" style={bg(dayPhoto(d.name, i))} aria-pressed={sel.id === d.id} onClick={() => setOpen(d.id)}>
              <span className="play icon-btn accent" aria-hidden="true">
                <Icon name="play" size={16} />
              </span>
              <span className="small" style={{ fontWeight: 600, opacity: 0.85 }}>
                {d.items.length} øvelser · ca. {duration(estimatedMinutes(d))}
              </span>
              <h3>{d.name}</h3>
            </button>
          ))}
        </div>
        <div className="row-between">
          <h2>{sel.name}</h2>
          <button className="btn lg" onClick={() => start(prog.id, sel.id)}>
            <Icon name="play" size={18} />
            Start pas
          </button>
        </div>
        <ProgramView program={{ ...prog, days: [sel] }} db={db} />
      </div>
    </>
  )
}

function MyNutrition({ me }: { me: Profile }) {
  const db = useDb()
  const plan = db.nutrition.find((n) => n.clientId === me.id)
  return (
    <>
      <PageHead title="Kostvejledning" />
      <div className="food-banner" style={{ ...bg(photos.food[1]!), marginBottom: 20 }} role="img" aria-label="Skål med grøntsager, kikærter og avocado" />
      {plan ? <NutritionView plan={plan} /> : <Empty>{site.trainerName} har ikke lagt en kostvejledning ind endnu.</Empty>}
    </>
  )
}

function MyGoals({ me }: { me: Profile }) {
  const db = useDb()
  const goals = db.goals.filter((g) => g.clientId === me.id).sort((a, b) => Number(a.done) - Number(b.done) || a.deadline.localeCompare(b.deadline))
  return (
    <>
      <PageHead title="Mål" sub={`Målene sætter du sammen med ${site.trainerName}.`} />
      <section className="panel tight">
        {goals.length === 0 ? (
          <Empty>Ingen mål endnu. I sætter dem til opstartsmødet.</Empty>
        ) : (
          <ul className="list">
            {goals.map((g) => (
              <li key={g.id}>
                <GoalLine goal={g} />
              </li>
            ))}
          </ul>
        )}
      </section>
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

function Booking({ me }: { me: Profile }) {
  const db = useDb()
  const toast = useToast()
  const hasProgram = !!activeProgram(db, me.id)
  const hadStart = db.bookings.some((b) => b.clientId === me.id && b.kind === 'Opstartsmøde' && b.status === 'booket')
  const [kind, setKind] = useState<BookingKind>(hadStart || hasProgram ? 'Træning' : 'Opstartsmøde')
  const [slot, setSlot] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const mine = upcoming(db, me.id)
  const lateLimit = Date.now() + 24 * 3600000
  useEffect(() => setSlot(null), [kind])
  return (
    <>
      <PageHead title="Book tid" sub="Vælg en ledig tid. Du kan aflyse frem til 24 timer før." />
      <div className="grid-2">
        <section className="panel stack">
          <div className="toggle-group">
            {(['Træning', 'Videokald', 'Opfølgning', 'Opstartsmøde'] as BookingKind[]).map((k) => (
              <button key={k} className="toggle" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {k}
              </button>
            ))}
          </div>
          <SlotPicker from={plusDays(0)} days={weeksAhead(db)} value={slot} onChange={setSlot} />
          <label className="field">
            <span>Hvad vil du gerne tale om? <span className="hint">valgfri</span></span>
            <textarea id="bk-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'Træning' ? 'Fx at du vil arbejde med squat-teknik' : 'Fx spørgsmål til kosten, eller at knæet driller'} />
            <span className="hint">{site.trainerName} kan se det, før I mødes.</span>
          </label>
          <div>
            <button
              className="btn"
              disabled={!slot}
              onClick={() => {
                book(me.id, new Date(slot!), kind, note)
                toast(`Booket: ${relative(slot!)}`)
                setSlot(null)
                setNote('')
              }}
            >
              {slot ? `Book ${relative(slot)}` : 'Vælg en tid'}
            </button>
          </div>
        </section>
        <section className="panel tight">
          <div className="panel-head">
            <h3>Dine bookinger</h3>
          </div>
          {mine.length === 0 ? (
            <Empty>Du har ingen kommende tider.</Empty>
          ) : (
            <ul className="list">
              {mine.map((b) => {
                const late = new Date(b.start).getTime() < lateLimit
                return (
                  <li key={b.id} className="row-between">
                    <span>
                      <b>{dayLong(b.start)}</b> <span className="mono small">kl. {time(b.start)}</span>
                      <span className="small muted" style={{ display: 'block' }}>{b.kind}</span>
                      {b.note && <span className="booking-note">“{b.note}”</span>}
                      {b.kind === 'Videokald' && <VideoCallButton clientId={me.id} me="client" className="btn sm" label="Deltag i videokald" />}
                    </span>
                    {late ? (
                      <span className="small muted" style={{ maxWidth: 160, textAlign: 'right' }}>
                        Under 24 timer. Skriv til {site.trainerName} for at aflyse.
                      </span>
                    ) : (
                      <ConfirmButton onConfirm={() => (cancelBooking(b.id), toast('Tiden er aflyst'))} confirmText="Aflys tiden">
                        Aflys
                      </ConfirmButton>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

function Contact({ me }: { me: Profile }) {
  const db = useDb()
  const toast = useToast()
  return (
    <>
      <PageHead title="Kontakt" sub={`Skriv i appen, tag et videokald eller send en mail til ${site.trainerName}.`} />
      <section className="panel stack">
        <div className="row" style={{ gap: 14 }}>
          <Avatar name={site.trainerName} photo={db.trainer.photo} size={64} />
          <div>
            <h3>{site.trainerName}</h3>
            <span className="small muted">{db.trainer.title}</span>
          </div>
        </div>
        <div className="row">
          <VideoCallButton clientId={me.id} me="client" className="btn" label="Start videokald" />
        </div>
        <p className="label" style={{ marginTop: 8 }}>E-mail</p>
        <CopyText text={site.email} />
        <p className="label" style={{ marginTop: 8 }}>Telefon</p>
        <span style={{ fontWeight: 600 }}>{site.phone}</span>
      </section>
      <section className="panel stack" style={{ marginTop: 16 }}>
        <h3>Din profil og dine data</h3>
        <p className="small muted">Du kan slette din profil når som helst. Alt, hvad du har logget og skrevet, bliver slettet med det samme og kan ikke hentes tilbage.</p>
        <div>
          <ConfirmButton onConfirm={async () => {
            const r = await deleteMyAccount()
            if (!r.ok) toast(r.error)
          }} confirmText="Tryk igen for at slette alt">
            Slet min profil
          </ConfirmButton>
        </div>
      </section>
    </>
  )
}

function History({ me }: { me: Profile }) {
  const db = useDb()
  const exs = exerciseMap(db)
  const logs = db.logs.filter((l) => l.clientId === me.id && l.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  useEffect(() => {
    markFeedbackRead(me.id)
  }, [me.id])
  return (
    <>
      <PageHead title="Historik" sub={`Dine gennemførte pas og feedback fra ${site.trainerName}.`} />
      {logs.length === 0 ? (
        <Empty icon="chart">Du har ikke logget nogen pas endnu. De dukker op her, når du trykker “Afslut pas”.</Empty>
      ) : (
        <div className="stack">
          {logs.map((l) => {
            const mins = l.finishedAt ? Math.round((new Date(l.finishedAt).getTime() - new Date(l.startedAt).getTime()) / 60000) : 0
            const ids = [...new Set(l.sets.map((x) => x.itemId))]
            return (
              <section key={l.id} className="panel stack">
                <div className="row-between">
                  <div>
                    <h3>{l.dayName}</h3>
                    <span className="small muted">{relative(l.startedAt)} · {duration(mins)} · {l.sets.filter((x) => x.done).length} sæt</span>
                  </div>
                  {l.feedback ? <span className="pill accent"><Icon name="chat" size={13} />Feedback</span> : <span className="pill">Venter på feedback</span>}
                </div>
                <div className="row" style={{ gap: 6 }}>
                  {ids.map((iid) => {
                    const sets = l.sets.filter((x) => x.itemId === iid && x.done)
                    const ex = exs.get(sets[0]?.exerciseId ?? '')
                    if (!ex || !sets.length) return null
                    const best = sets.reduce((a, b) => ((b.weight ?? 0) > (a.weight ?? 0) ? b : a))
                    return (
                      <span key={iid} className="pill">
                        {ex.name} {best.weight != null ? `${String(best.weight).replace('.', ',')} kg × ${best.reps}` : `${best.reps}`}
                      </span>
                    )
                  })}
                </div>
                {l.comment && <p className="small muted">Din kommentar: “{l.comment}”</p>}
                {l.feedback && (
                  <div className="feedback stack" style={{ gap: 6 }}>
                    <span className="label">{site.trainerName} skrev · {dateLong(l.feedback.createdAt)}</span>
                    <p className="pre">{l.feedback.text}</p>
                  </div>
                )}
              </section>
            )
          })}
        </div>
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
  const done = db.logs.filter((l) => l.clientId === me.id && l.finishedAt)
  const totalKg = done.reduce((n, l) => n + l.sets.reduce((m, x) => m + (x.done && x.weight && x.reps ? x.weight * x.reps : 0), 0), 0)
  return (
    <>
      <PageHead title="Rekorder" sub="Dine bedste løft og hvor meget du har løftet." />
      {done.length === 0 ? (
        <Empty icon="trophy">Når du har logget dit første pas, kommer dine rekorder her.</Empty>
      ) : (
        <div className="stack-lg">
          <div className="stat-tiles">
            <div className="stat-tile accent">
              <Icon name="trophy" size={26} />
              <div>
                <b>{recs.length}</b>
                <span className="small muted">øvelser med rekord</span>
              </div>
            </div>
            <div className="stat-tile">
              <span className="tile-ico"><Icon name="dumbbell" /></span>
              <div>
                <b>{totalKg >= 1000 ? `${String(Math.round(totalKg / 100) / 10).replace('.', ',')} t` : `${totalKg} kg`}</b>
                <span className="small muted">løftet i alt</span>
              </div>
            </div>
            <div className="stat-tile">
              <span className="tile-ico"><Icon name="flame" /></span>
              <div>
                <b>{done.length}</b>
                <span className="small muted">pas i alt</span>
              </div>
            </div>
          </div>
          <section className="panel stack">
            <h3>Løftet pr. uge</h3>
            <VolumeChart weeks={weeks} />
          </section>
          <section className="panel tight">
            <div className="panel-head">
              <h3>Bedste løft</h3>
              <span className="small muted">estimeret 1RM = hvad du cirka kan løfte én gang</span>
            </div>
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
                    <span className="rec-val">
                      <b>{fmtKg(r.weight)} × {r.reps}</b>
                      <span className="small muted">1RM ca. {fmtKg(Math.round(r.e1rm * 2) / 2)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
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

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { FREE, addExerciseToLog, addSet, discardWorkout, exerciseMap, finishWorkout, readinessScore, removeExerciseFromLog, removeSet, setReadiness, updateSet } from '../../data/api'
import type { Exercise, LoggedSet, ProgramDay, ProgramItem, Profile } from '../../data/types'
import { ExerciseBrowser } from '../admin/Library'
import { site } from '../../config'
import { Icon } from '../../components/icons'
import { ExerciseArt, ExerciseInfo } from '../../components/exercise'
import { ConfirmButton, Modal, PlateBar } from '../../components/ui'
import { bests, fmtDuration, fmtKg, isBarbell, isPR, isTimed, lastSetsForExercise, progressionStep, suggestion } from '../../lib/training'

// Kundens pas vises med én ting ad gangen, så man ikke bliver forstyrret:
// dagsform (ét spørgsmål pr. skærm), ét sæt, pause, næste sæt og til sidst afslutning.
// Passet dækker hele skærmen uden menu. Alt andet ligger i oversigten, som kunden selv åbner.

interface Rest {
  end: number
  total: number
  itemId: string
  setNo: number
}

export function Workout({ me, logId }: { me: Profile; logId: string }) {
  const db = useDb()
  const { nav } = useRouter()
  const log = db.logs.find((l) => l.id === logId && l.clientId === me.id)
  const free = log?.programId === FREE
  const program = log && db.programs.find((p) => p.id === log.programId)
  // Frit pas: dagen bygges ud fra de øvelser, kunden har tilføjet
  const day: ProgramDay | undefined = free
    ? {
        id: FREE,
        name: 'Frit pas',
        items: [...new Set(log!.sets.map((x) => x.itemId))].map((iid) => {
          const sets = log!.sets.filter((x) => x.itemId === iid)
          return { id: iid, exerciseId: sets[0]!.exerciseId, sets: sets.length, reps: String(sets[0]!.reps ?? ''), load: '', restSec: 90, note: '' }
        }),
      }
    : program?.days.find((d) => d.id === log!.dayId)
  const exs = exerciseMap(db)
  const prev = useMemo(() => bests(db.logs, me.id, logId), [db.logs, me.id, logId])
  // Den øvelse, kunden er i gang med. Uden valg er det den første, der mangler sæt.
  const [picked, setPicked] = useState<string | null>(null)
  const [rest, setRest] = useState<Rest | null>(null)
  const [sheet, setSheet] = useState<'overview' | 'picker' | null>(null)
  const [ending, setEnding] = useState(false)
  const [comment, setComment] = useState('')
  const [summary, setSummary] = useState<{ sets: number; prs: string[]; minutes: number } | null>(null)

  useWakeLock(!!log && !log.finishedAt)

  if (summary)
    return (
      <Screen step="summary">
        <div className="wo-body wo-center">
          <h1 tabIndex={-1}>Pas gennemført</h1>
          <div className="stat-line">
            <div className="stat">
              <b>{summary.sets}</b>
              <span className="small muted">sæt</span>
            </div>
            <div className="stat">
              <b>{summary.minutes}</b>
              <span className="small muted">{summary.minutes === 1 ? 'minut' : 'minutter'}</span>
            </div>
            <div className="stat">
              <b>{summary.prs.length}</b>
              <span className="small muted">{summary.prs.length === 1 ? 'ny rekord' : 'nye rekorder'}</span>
            </div>
          </div>
          {summary.prs.length > 0 && (
            <ul className="list boxed">
              {summary.prs.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <p className="muted small">{site.trainerName} kan se dit pas i din træningslog.</p>
        </div>
        <div className="wo-actions">
          <button className="btn lg block" onClick={() => nav('kunde')}>
            Til forsiden
          </button>
          <button className="btn ghost lg block" onClick={() => nav('kunde/historik')}>
            Se dine pas
          </button>
        </div>
      </Screen>
    )

  if (!log || !day)
    return (
      <Screen step="missing">
        <div className="wo-body wo-center">
          <h1 tabIndex={-1}>Passet findes ikke længere</h1>
        </div>
        <div className="wo-actions">
          <button className="btn lg block" onClick={() => nav('kunde')}>
            Til forsiden
          </button>
        </div>
      </Screen>
    )

  const setsOf = (itemId: string) => log.sets.filter((s) => s.itemId === itemId)
  const doneCount = log.sets.filter((s) => s.done).length
  const total = log.sets.length
  const missing = day.items.filter((i) => setsOf(i.id).some((s) => !s.done))
  const item = missing.find((i) => i.id === picked) ?? missing[0]
  const sets = item ? setsOf(item.id) : []
  const set = sets.find((s) => !s.done)

  const finish = () => {
    const prs: string[] = []
    for (const it of day.items) {
      const ex = exs.get(it.exerciseId)
      const p = prev.get(it.exerciseId)
      const best = setsOf(it.id).filter((s) => isPR(s, p)).sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || (b.reps ?? 0) - (a.reps ?? 0))[0]
      if (best && ex) prs.push(`${ex.name}: ${fmtKg(best.weight)} × ${best.reps}`)
    }
    const minutes = Math.max(1, Math.round((Date.now() - new Date(log.startedAt).getTime()) / 60000))
    finishWorkout(log.id, comment)
    setSummary({ sets: doneCount, prs, minutes })
  }

  const completeSet = (it: ProgramItem, s: LoggedSet) => {
    updateSet(log.id, it.id, s.setNo, { done: true })
    setPicked(it.id)
    // Ingen pause efter det allersidste sæt
    if (it.restSec && doneCount + 1 < total) setRest({ end: Date.now() + it.restSec * 1000, total: it.restSec, itemId: it.id, setNo: s.setNo })
  }

  const asking = !log.readiness && doneCount === 0
  const lowDay = !!log.readiness && readinessScore(log.readiness) <= 2.5 && doneCount < 3
  const lastSet = rest && log.sets.find((s) => s.itemId === rest.itemId && s.setNo === rest.setNo)

  let step: string
  let body: React.ReactNode
  if (asking) {
    step = 'ready'
    body = <ReadinessCheck logId={log.id} />
  } else if (rest && item && set) {
    step = `rest-${rest.itemId}-${rest.setNo}`
    body = (
      <RestScreen
        rest={rest}
        pr={!!lastSet && isPR(lastSet, prev.get(lastSet.exerciseId))}
        next={{ name: exs.get(item.exerciseId)?.name ?? 'Slettet øvelse', newExercise: item.id !== rest.itemId, setText: `Sæt ${sets.indexOf(set) + 1} af ${sets.length}`, target: setText(set, isTimed(item)) }}
        onChange={setRest}
        onUndo={() => {
          updateSet(log.id, rest.itemId, rest.setNo, { done: false })
          setPicked(rest.itemId)
          setRest(null)
        }}
      />
    )
  } else if (item && set && !ending) {
    step = `set-${item.id}-${set.setNo}`
    const last = lastSetsForExercise(db.logs, me.id, item.exerciseId, log.id)
    body = (
      <SetScreen
        item={item}
        ex={exs.get(item.exerciseId)}
        set={set}
        no={sets.indexOf(set) + 1}
        sets={sets}
        last={last}
        hint={lowDay ? 'Lav dagsform i dag. Gå lidt ned i vægt.' : suggestion(item, exs.get(item.exerciseId), last)?.text ?? null}
        onSets={(n) => (n > sets.length ? addSet(log.id, item.id) : removeSet(log.id, item.id))}
        onChange={(patch) => updateSet(log.id, item.id, set.setNo, patch)}
        onDone={() => completeSet(item, set)}
      />
    )
  } else if (total === 0) {
    step = 'empty'
    body = (
      <>
        <div className="wo-body wo-center">
          <h1 tabIndex={-1}>Hvad vil du starte med?</h1>
          <p className="muted">Vælg en øvelse. Du kan tilføje flere undervejs.</p>
        </div>
        <div className="wo-actions">
          <button className="btn lg block" onClick={() => setSheet('picker')}>
            Vælg øvelse
          </button>
        </div>
      </>
    )
  } else {
    step = 'end'
    body = (
      <>
        <div className="wo-body wo-center">
          <h1 tabIndex={-1}>{item ? 'Vil du slutte nu?' : 'Det var det sidste sæt'}</h1>
          <p className="muted">
            Du har lavet {doneCount} af {total} sæt.
          </p>
          <label className="field">
            <span>
              Kommentar til {site.trainerName} <span className="hint">valgfri</span>
            </span>
            <textarea id={`wo-comment-${log.id}`} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Fx hvordan det føltes, eller hvis noget gjorde ondt" />
          </label>
        </div>
        <div className="wo-actions">
          <button className="btn lg block" onClick={finish} disabled={doneCount === 0}>
            Afslut pas
          </button>
          {item ? (
            <button className="btn ghost lg block" onClick={() => setEnding(false)}>
              Fortsæt passet
            </button>
          ) : (
            free && (
              <button className="btn ghost lg block" onClick={() => setSheet('picker')}>
                Tilføj øvelse
              </button>
            )
          )}
        </div>
      </>
    )
  }

  return (
    <Screen
      step={step}
      head={
        <header className="wo-top">
          <button className="icon-btn" onClick={() => nav('kunde')} aria-label="Gå ud af passet. Det bliver gemt.">
            <Icon name="x" size={20} />
          </button>
          <span className="wo-progress" role="progressbar" aria-label="Sæt gennemført" aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneCount}>
            <span style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }} />
          </span>
          <button className="icon-btn" onClick={() => setSheet('overview')} aria-label="Oversigt over passet" aria-haspopup="dialog" style={asking ? { visibility: 'hidden' } : undefined}>
            <Icon name="clipboard" size={20} />
          </button>
        </header>
      }
    >
      {body}
      {sheet === 'overview' && (
        <Modal
          title={day.name}
          onClose={() => setSheet(null)}
          footer={
            <>
              <ConfirmButton
                className="btn quiet"
                onConfirm={() => {
                  discardWorkout(log.id)
                  nav('kunde')
                }}
                confirmText="Ja, slet passet"
              >
                Slet passet
              </ConfirmButton>
              <button
                className="btn ghost"
                disabled={doneCount === 0}
                onClick={() => {
                  setRest(null)
                  setEnding(true)
                  setSheet(null)
                }}
              >
                Afslut nu
              </button>
            </>
          }
        >
          <ul className="wo-list">
            {day.items.map((it) => (
              <OverviewItem
                key={it.id}
                logId={log.id}
                item={it}
                ex={exs.get(it.exerciseId)}
                sets={setsOf(it.id)}
                current={it.id === item?.id}
                removable={free}
                isRecord={(s) => isPR(s, prev.get(it.exerciseId))}
                onGo={() => {
                  setPicked(it.id)
                  setRest(null)
                  setEnding(false)
                  setSheet(null)
                }}
              />
            ))}
          </ul>
          {free && (
            <button className="btn ghost block" onClick={() => setSheet('picker')}>
              <Icon name="plus" size={18} />
              Tilføj øvelse
            </button>
          )}
        </Modal>
      )}
      {sheet === 'picker' && (
        <Modal title="Tilføj øvelse" onClose={() => setSheet(null)} wide footer={<button className="btn" onClick={() => setSheet(null)}>Færdig</button>}>
          <ExerciseBrowser
            dayName="Frit pas"
            days={[day]}
            activeId={day.id}
            onDay={() => {}}
            inDay={day.items.map((i) => i.exerciseId)}
            onPick={(e) => addExerciseToLog(log.id, e.id)}
          />
        </Modal>
      )}
    </Screen>
  )
}

/** "8 reps, 40 kg" eller "45 sek." */
const setText = (s: LoggedSet, timed: boolean) =>
  [s.reps != null && (timed ? fmtDuration(s.reps) : `${s.reps} reps`), s.weight != null && fmtKg(s.weight)].filter(Boolean).join(', ')

/** Hele skærmen uden menu. Siden bagved kan ikke nås, og beskeder springer ikke frem (se apple.css). */
function Screen({ step, head, children }: { step: string; head?: React.ReactNode; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const shell = document.querySelector('.shell')
    shell?.setAttribute('inert', '')
    document.documentElement.classList.add('in-workout')
    return () => {
      shell?.removeAttribute('inert')
      document.documentElement.classList.remove('in-workout')
    }
  }, [])
  // Nyt trin: start fra toppen, og lad skærmlæsere læse overskriften
  useEffect(() => {
    root.current?.scrollTo(0, 0)
    root.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [step])
  return createPortal(
    <div className="wo role-client" ref={root}>
      <div className="wo-col">
        {head}
        <main className="wo-step" key={step}>
          {children}
        </main>
      </div>
    </div>,
    document.body,
  )
}

/** "40 kg × 8, 8, 8" eller "45, 45, 40 sek." */
const lastText = (last: LoggedSet[], timed: boolean) =>
  `${last[0]!.weight != null ? `${fmtKg(last[0]!.weight)} × ` : ''}${last.map((s) => s.reps ?? '–').join(', ')}${timed ? ' sek.' : ''}`

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** Sekunder tilbage til et tidspunkt. Vibrerer én gang, når tiden er gået. */
function useCountdown(end: number | null) {
  const [now, setNow] = useState(Date.now())
  const buzzed = useRef(false)
  useEffect(() => {
    if (end == null) return
    setNow(Date.now())
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [end])
  const left = end == null ? null : Math.max(0, Math.ceil((end - now) / 1000))
  useEffect(() => {
    if (left !== 0) buzzed.current = false
    else if (!buzzed.current) {
      buzzed.current = true
      try {
        navigator.vibrate?.([200, 100, 200])
      } catch {
        /* ikke understøttet */
      }
    }
  }, [left])
  return left
}

const RING = 2 * Math.PI * 46

function Ring({ left, total }: { left: number; total: number }) {
  return (
    <div className={`wo-ring ${left === 0 ? 'ready' : ''}`} role="timer" aria-live="off">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" />
        <circle className="run" cx="50" cy="50" r="46" strokeDasharray={RING} strokeDashoffset={left === 0 ? 0 : RING * (1 - Math.min(1, left / total))} />
      </svg>
      {left === 0 ? <Icon name="check" size={64} /> : <b>{mmss(left)}</b>}
    </div>
  )
}

function SetScreen(props: {
  item: ProgramItem
  ex?: Exercise
  set: LoggedSet
  no: number
  sets: LoggedSet[]
  last: LoggedSet[]
  hint: string | null
  onChange: (p: SetPatch) => void
  onSets: (n: number) => void
  onDone: () => void
}) {
  const { item, ex, set, no, sets, last, hint, onChange, onSets, onDone } = props
  const [info, setInfo] = useState(false)
  const [timer, setTimer] = useState<{ end: number; total: number } | null>(null)
  const left = useCountdown(timer?.end ?? null)
  const timed = isTimed(item)
  // Store løft foreslås op med 5 kg, men knappen går 2,5 ad gangen, så alle vægte kan rammes
  const jump = progressionStep(ex, item)
  const loaded = /vægtstang|håndvægt|kettlebell|maskine|kabel/i.test(ex?.equipment ?? '')
  return (
    <>
      <div className="wo-body">
        {timer && left != null ? (
          <div className="wo-hold">
            <Ring left={left} total={timer.total} />
          </div>
        ) : (
          <button type="button" className="wo-art" onClick={() => setInfo(true)} disabled={!ex} aria-label="Se øvelsen">
            <ExerciseArt ex={ex} size={220} />
            <span className="wo-art-link">Se øvelsen</span>
          </button>
        )}
        <div className="wo-title">
          <h1 tabIndex={-1}>{ex?.name ?? 'Slettet øvelse'}</h1>
          <p className="wo-set">
            Sæt {no} af {sets.length}
            <span className="wo-dots" aria-hidden="true">
              {sets.map((s) => (
                <i key={s.setNo} className={s.done ? 'on' : s === set ? 'now' : ''} />
              ))}
            </span>
          </p>
        </div>
        <div className="wo-hint">
          {last.length > 0 && <p>Sidst: {lastText(last, timed)}</p>}
          {(item.note || hint) && <p>{item.note || hint}</p>}
        </div>
      </div>
      <div className="wo-actions">
        <div className="steppers">
          <KgStepper s={set} step={jump === 5 ? 2.5 : jump} empty={loaded ? 'Vælg vægt' : 'Kropsvægt'} onChange={onChange} />
          <Stepper id={`s-${item.id}`} kind="sets" label="Sæt" unit="" setNo={no} value={sets.length} step={1} min={no} max={12} readOnly onChange={(n) => n != null && onSets(n)} />
          <RepsStepper s={set} timed={timed} onChange={onChange} />
        </div>
        {isBarbell(ex) && set.weight != null && set.weight > 20 && <PlateBar total={set.weight} />}
        {timed && !!set.reps && (
          <button className="btn ghost lg block" onClick={() => setTimer(timer && left ? null : { end: Date.now() + set.reps! * 1000, total: set.reps! })}>
            <Icon name={timer && left ? 'pause' : 'clock'} size={20} />
            {timer && left ? 'Stop timer' : timer ? 'Tag tid igen' : `Start timer, ${fmtDuration(set.reps)}`}
          </button>
        )}
        <button className="btn lg block" onClick={onDone}>
          Udført
        </button>
      </div>
      {info && ex && (
        <Modal title={ex.name} onClose={() => setInfo(false)} wide>
          <ExerciseInfo ex={ex} />
        </Modal>
      )}
    </>
  )
}

function RestScreen(props: { rest: Rest; pr: boolean; next: { name: string; newExercise: boolean; setText: string; target: string }; onChange: (r: Rest | null) => void; onUndo: () => void }) {
  const { rest, pr, next, onChange, onUndo } = props
  const left = useCountdown(rest.end) ?? 0
  const ready = left === 0
  const shift = (sec: number) => {
    const end = Math.max(Date.now(), Math.max(Date.now(), rest.end) + sec * 1000)
    onChange({ ...rest, end, total: Math.max(rest.total, Math.ceil((end - Date.now()) / 1000)) })
  }
  return (
    <>
      <div className="wo-body wo-center wo-rest">
        <h1 tabIndex={-1}>{ready ? 'Klar til næste sæt' : pr ? 'Ny rekord. Hold pause' : 'Pause'}</h1>
        <Ring left={left} total={rest.total} />
        <div className="wo-shift">
          <button className="btn ghost" onClick={() => shift(-15)} disabled={ready} aria-label="15 sekunder kortere">
            −15 s
          </button>
          <button className="btn ghost" onClick={() => shift(15)} aria-label="15 sekunder længere">
            +15 s
          </button>
        </div>
        <div className="wo-next">
          <span className="muted">{next.newExercise ? 'Næste øvelse' : 'Næste sæt'}</span>
          <b>{next.name}</b>
          <span className="muted">
            {next.setText}
            {next.target && `, ${next.target}`}
          </span>
        </div>
      </div>
      <div className="wo-actions">
        <button className={`btn lg block ${ready ? '' : 'ghost'}`} onClick={() => onChange(null)}>
          {ready ? 'Start næste sæt' : 'Spring pausen over'}
        </button>
        <button className="btn quiet block" onClick={onUndo}>
          Ret det sidste sæt
        </button>
      </div>
    </>
  )
}

/** En øvelse i oversigten. Tryk for at se og rette sættene. */
function OverviewItem(props: { logId: string; item: ProgramItem; ex?: Exercise; sets: LoggedSet[]; current: boolean; removable?: boolean; isRecord: (s: LoggedSet) => boolean; onGo: () => void }) {
  const { logId, item, ex, sets, current, removable, isRecord, onGo } = props
  const [open, setOpen] = useState(false)
  const done = sets.filter((s) => s.done).length
  const timed = isTimed(item)
  return (
    <li className={current ? 'current' : ''}>
      <button type="button" className="wo-row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ExerciseArt ex={ex} size={52} still />
        <span className="grow">
          <b>{ex?.name ?? 'Slettet øvelse'}</b>
          <span className="small muted">
            {done === sets.length ? 'Færdig' : `${done} af ${sets.length} sæt`}
            {current && ', i gang'}
          </span>
        </span>
        <Icon name="chevron-right" size={20} />
      </button>
      {open && (
        <div className="wo-sets">
          {sets.map((s) => (
            <div key={s.setNo} className={`set-grid ${s.done ? 'is-done' : ''}`}>
              <span className="set-no">{isRecord(s) ? <span className="pr">PR</span> : s.setNo}</span>
              <RepsStepper s={s} timed={timed} compact onChange={(p) => updateSet(logId, item.id, s.setNo, p)} />
              <KgStepper s={s} step={2.5} compact onChange={(p) => updateSet(logId, item.id, s.setNo, p)} />
              <button className="set-check" aria-pressed={s.done} aria-label={s.done ? `Fortryd sæt ${s.setNo}` : `Sæt ${s.setNo} færdigt`} onClick={() => updateSet(logId, item.id, s.setNo, { done: !s.done })}>
                <Icon name="check" size={22} />
              </button>
            </div>
          ))}
          <div className="row">
            {done < sets.length && !current && (
              <button className="btn sm" onClick={onGo}>
                Tag denne nu
              </button>
            )}
            <button className="btn ghost sm" onClick={() => addSet(logId, item.id)}>
              Tilføj sæt
            </button>
            {removable && done === 0 && (
              <button className="btn quiet sm" onClick={() => removeExerciseFromLog(logId, item.id)}>
                Fjern øvelse
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  )
}

type SetPatch = { weight?: number | null; reps?: number | null }

const RepsStepper = ({ s, timed, compact, onChange }: { s: LoggedSet; timed: boolean; compact?: boolean; onChange: (p: SetPatch) => void }) => (
  <Stepper id={`r-${s.itemId}-${s.setNo}`} kind="reps" label={timed ? 'Sek.' : 'Reps'} unit={timed ? 'sek.' : 'reps'} setNo={s.setNo} value={s.reps} step={timed ? 5 : 1} compact={compact} onChange={(reps) => onChange({ reps })} />
)

const KgStepper = ({ s, step, empty, compact, onChange }: { s: LoggedSet; step: number; empty?: string; compact?: boolean; onChange: (p: SetPatch) => void }) => (
  <Stepper id={`w-${s.itemId}-${s.setNo}`} kind="kg" label="Vægt" unit="kg" setNo={s.setNo} value={s.weight} step={step} empty={empty} compact={compact} onChange={(weight) => onChange({ weight: weight || null })} />
)

/** Tal med minus og plus. Hold en knap nede for at gå hurtigt, eller tryk på tallet for at skrive det. */
function Stepper(props: {
  id: string
  kind: 'kg' | 'reps' | 'sets'
  label: string
  unit: string
  setNo: number
  value: number | null
  step: number
  min?: number
  max?: number
  /** Vises, når der ikke er noget tal, fx "Kropsvægt" */
  empty?: string
  readOnly?: boolean
  compact?: boolean
  onChange: (v: number | null) => void
}) {
  const { id, kind, label, unit, setNo, value, step, min = 0, max = 9999, empty = '–', readOnly, compact, onChange } = props
  const show = value == null ? '' : String(value).replace('.', ',')
  // Teksten gemmes, mens man skriver, så "62," ikke bliver til "62", før man når at skrive 5
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? show
  const latest = useRef({ value, onChange })
  latest.current = { value, onChange }
  const hold = useRef<{ timer: number; held: boolean }>({ timer: 0, held: false })

  const bump = (dir: 1 | -1) => {
    const now = latest.current.value ?? 0
    const next = Math.min(max, Math.max(min, Math.round((now + dir * step) * 100) / 100))
    setDraft(null)
    if (next !== now) latest.current.onChange(next)
  }
  const stop = () => window.clearTimeout(hold.current.timer)
  const start = (dir: 1 | -1) => {
    stop()
    hold.current.held = false
    const repeat = () => {
      hold.current.held = true
      bump(dir)
      hold.current.timer = window.setTimeout(repeat, 120)
    }
    hold.current.timer = window.setTimeout(repeat, 450)
  }
  useEffect(() => stop, [])

  const button = (dir: 1 | -1) => (
    <button
      type="button"
      className={dir === 1 ? 'plus' : 'minus'}
      aria-label={`${label}${kind === 'sets' ? '' : `, sæt ${setNo}`}: ${String(step).replace('.', ',')} ${dir === 1 ? 'mere' : 'mindre'}`}
      disabled={dir === -1 ? (value ?? 0) <= min : (value ?? 0) >= max}
      onPointerDown={(e) => e.button === 0 && start(dir)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        // Klikket efter et langt tryk tæller ikke med
        if (hold.current.held) hold.current.held = false
        else bump(dir)
      }}
    >
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d={dir === 1 ? 'M10 3.5v13M3.5 10h13' : 'M3.5 10h13'} />
      </svg>
    </button>
  )

  return (
    <div className={`stepper ${kind} ${compact ? 'compact' : ''} ${!text && empty !== '–' ? 'no-value' : ''}`}>
      {!compact && button(-1)}
      <label className="stepper-val">
        <span className="stepper-num">
          <input
            id={compact ? `o-${id}` : id}
            inputMode={kind === 'kg' ? 'decimal' : 'numeric'}
            autoComplete="off"
            aria-label={kind === 'sets' ? 'Antal sæt' : `${label}, sæt ${setNo}`}
            value={text}
            placeholder={empty}
            readOnly={readOnly}
            style={{ width: text || empty === '–' ? `${Math.max(1, text.length) + (text.includes(',') ? -0.4 : 0.2)}ch` : `${empty.length}ch` }}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const t = e.target.value.replace('.', ',')
              if (!(kind === 'kg' ? /^\d{0,3}(,\d{0,2})?$/ : /^\d{0,4}$/).test(t)) return
              setDraft(t)
              onChange(t === '' || t === ',' ? null : Number(t.replace(',', '.')))
            }}
            onBlur={() => setDraft(null)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
              e.preventDefault()
              bump(e.key === 'ArrowUp' ? 1 : -1)
            }}
          />
          {(compact || kind === 'kg') && (text || compact) && <span className="stepper-unit">{unit}</span>}
        </span>
        {!compact && <span className="stepper-lbl">{label}</span>}
      </label>
      {!compact && button(1)}
    </div>
  )
}

/** Holder skærmen tændt under passet, hvor browseren tillader det */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return
    let lock: { release: () => Promise<void> } | null = null
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    nav.wakeLock?.request('screen').then(
      (l) => (lock = l),
      () => {},
    )
    return () => {
      lock?.release().catch(() => {})
    }
  }, [on])
}

/** Hurtigt check-in før passet: søvn, energi og ømhed fra 1 til 5 */
const READINESS: { k: 'sleep' | 'energy' | 'soreness'; label: string; words: string[] }[] = [
  { k: 'sleep', label: 'Hvordan har du sovet?', words: ['Meget dårligt', 'Dårligt', 'OK', 'Godt', 'Rigtig godt'] },
  { k: 'energy', label: 'Hvordan er din energi?', words: ['Helt flad', 'Træt', 'OK', 'Frisk', 'Fuld af energi'] },
  { k: 'soreness', label: 'Er du øm i musklerne?', words: ['Slet ikke', 'Lidt', 'Noget', 'Meget', 'Rigtig øm'] },
]

function ReadinessCheck({ logId }: { logId: string }) {
  const [r, setR] = useState({ sleep: 0, energy: 0, soreness: 0 })
  const [at, setAt] = useState(0)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const { k, label, words } = READINESS[at]!
  const pick = (n: number) => {
    const next = { ...r, [k]: n }
    setR(next)
    // Lad valget nå at blive vist, før næste spørgsmål kommer
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => (at < READINESS.length - 1 ? setAt(at + 1) : setReadiness(logId, next)), 220)
  }
  return (
    <>
      <div className="wo-body wo-center" key={k}>
        <span className="muted">
          Spørgsmål {at + 1} af {READINESS.length}
        </span>
        <h1 tabIndex={-1}>{label}</h1>
        <div className="wo-answers" role="group" aria-label={label}>
          {words.map((w, i) => (
            <button key={w} type="button" aria-pressed={r[k] === i + 1} onClick={() => pick(i + 1)}>
              {w}
            </button>
          ))}
        </div>
      </div>
      <div className="wo-actions wo-pair">
        {at > 0 && (
          <button className="btn ghost" onClick={() => setAt(at - 1)}>
            Tilbage
          </button>
        )}
        <button className="btn quiet" onClick={() => setReadiness(logId, { sleep: 3, energy: 3, soreness: 3 })}>
          Spring over
        </button>
      </div>
    </>
  )
}

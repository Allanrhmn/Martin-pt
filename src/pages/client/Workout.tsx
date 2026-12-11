import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { FREE, addExerciseToLog, addSet, discardWorkout, exerciseMap, finishWorkout, readinessScore, removeExerciseFromLog, setReadiness, updateSet } from '../../data/api'
import type { LoggedSet, ProgramDay, Profile } from '../../data/types'
import { ExerciseBrowser } from '../admin/Library'
import { site } from '../../config'
import { Icon } from '../../components/icons'
import { ExerciseArt } from '../../components/exercise'
import { ConfirmButton, Empty, Modal, PlateBar } from '../../components/ui'
import { ExerciseCell } from '../../components/shared'
import { bests, fmtKg, isBarbell, isPR, isTimed, lastSetsForExercise, suggestion } from '../../lib/training'

// Kundens pas: log vægt og reps sæt for sæt. Pausetimeren starter, når et sæt krydses af.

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
  const [picker, setPicker] = useState(false)
  const exs = exerciseMap(db)
  const prev = useMemo(() => bests(db.logs, me.id, logId), [db.logs, me.id, logId])
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null)
  const [comment, setComment] = useState('')
  const [summary, setSummary] = useState<{ sets: number; prs: string[]; minutes: number } | null>(null)

  useWakeLock(!!log && !log.finishedAt)

  if (summary)
    return (
      <Modal
        title="Pas gennemført"
        onClose={() => nav('kunde')}
        footer={
          <>
            <button className="btn ghost" onClick={() => nav('kunde/historik')}>
              Se dine pas
            </button>
            <button className="btn" onClick={() => nav('kunde')}>
              Til forsiden
            </button>
          </>
        }
      >
        <div className="stat-line">
          <div className="stat">
            <b>{summary.sets}</b>
            <span className="small muted">sæt</span>
          </div>
          <div className="stat">
            <b>{summary.minutes}</b>
            <span className="small muted">minutter</span>
          </div>
          <div className="stat">
            <b>{summary.prs.length}</b>
            <span className="small muted">nye rekorder</span>
          </div>
        </div>
        {summary.prs.length > 0 && (
          <ul className="list" style={{ border: '1px solid var(--line)', borderRadius: 'var(--r)' }}>
            {summary.prs.map((t) => (
              <li key={t} className="row">
                <span className="tile-ico warn"><Icon name="trophy" size={18} /></span> {t}
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">{site.trainerName} kan se dit pas i din træningslog.</p>
      </Modal>
    )

  if (!log || !day) return <Empty>Passet findes ikke længere.</Empty>

  const itemIds = day.items.map((i) => i.id)
  const currentId = itemIds.find((iid) => log.sets.some((x) => x.itemId === iid && !x.done)) ?? null
  const doneCount = log.sets.filter((s) => s.done).length
  const total = log.sets.length

  const finish = () => {
    const prs: string[] = []
    for (const it of day.items) {
      const ex = exs.get(it.exerciseId)
      const p = prev.get(it.exerciseId)
      const best = log.sets.filter((s) => s.itemId === it.id && isPR(s, p)).sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || (b.reps ?? 0) - (a.reps ?? 0))[0]
      if (best && ex) prs.push(`${ex.name}: ${fmtKg(best.weight)} × ${best.reps}`)
    }
    const minutes = Math.max(1, Math.round((Date.now() - new Date(log.startedAt).getTime()) / 60000))
    finishWorkout(log.id, comment)
    setSummary({ sets: doneCount, prs, minutes })
  }

  return (
    <>
      <header className="wo-head">
        <button className="icon-btn sm" onClick={() => nav('kunde')} aria-label="Tilbage til Hjem">
          <Icon name="chevron-left" size={20} />
        </button>
        <div className="wo-head-main">
          <h1>{day.name}</h1>
          <div className="wo-head-meta">
            <span className="wo-count">
              <b>{doneCount}</b>/{total} sæt
            </span>
            <span className="wo-progress" role="progressbar" aria-label="Sæt gennemført" aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneCount}>
              <span style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }} />
            </span>
          </div>
        </div>
        <ConfirmButton
          className="btn quiet sm wo-cancel"
          onConfirm={() => {
            discardWorkout(log.id)
            nav('kunde')
          }}
          confirmText="Ja, slet passet"
        >
          Annuller
        </ConfirmButton>
      </header>
      <div className="stack" style={{ paddingBottom: rest ? 170 : 0 }}>
        {!log.readiness && doneCount === 0 && <ReadinessCheck logId={log.id} />}
        {log.readiness && <ReadinessSummary r={log.readiness} />}
        {log.readiness && readinessScore(log.readiness) <= 2.5 && doneCount < 3 && (
          <div className="notice">
            <Icon name="heart" size={20} />
            <span>Lav dagsform i dag. Gå lidt ned i vægt.</span>
          </div>
        )}
        {free && day.items.length === 0 && (
          <Empty icon="dumbbell">
            Tilføj din første øvelse.
            <button className="btn" onClick={() => setPicker(true)}>
              <Icon name="plus" size={18} />
              Tilføj øvelse
            </button>
          </Empty>
        )}
        <ScrollToCurrent id={currentId} />
        {itemIds.map((iid, idx) => {
          const it = day.items.find((i) => i.id === iid)!
          const ex = exs.get(it.exerciseId)
          const sets = log.sets.filter((s) => s.itemId === iid)
          const last = lastSetsForExercise(db.logs, me.id, it.exerciseId, log.id)
          const sug = suggestion(it, ex, last)
          const timed = isTimed(it)
          const allDone = sets.every((s) => s.done)
          const w = sets.find((s) => !s.done)?.weight ?? sets[0]?.weight
          return (
            <section key={iid} id={`ex-${iid}`} className={`ex-card ${allDone ? 'done' : ''} ${iid === currentId ? 'current' : ''}`} style={{ scrollMarginTop: 90 }}>
              <div className="ex-card-head">
                <span className="ex-art-wrap">
                  <ExerciseArt ex={ex} size={72} />
                  <span className="ex-no">{allDone ? <Icon name="check" size={16} /> : idx + 1}</span>
                </span>
                <div className="grow">
                  {iid === currentId && doneCount > 0 && <span className="now-tag">Nu</span>}
                  <ExerciseCell ex={ex} />
                </div>
                <span className="pill" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {it.sets} × {it.reps}
                </span>
              </div>
              {(it.note || last.length > 0 || sug) && (
                <div className="ex-foot" style={{ paddingTop: 0 }}>
                  {it.note && <p className="small">{it.note}</p>}
                  <div className="ex-info">
                    {last.length > 0 && (
                      <p className="ex-info-row">
                        <span className="ex-info-lbl">Sidste gang</span>
                        <span className="mono">
                          {last[0]!.weight != null ? `${fmtKg(last[0]!.weight)} × ` : ''}
                          {last.map((s) => s.reps).join(', ')}
                          {timed ? ' sek.' : ''}
                        </span>
                      </p>
                    )}
                    {sug && (
                      <p className="ex-info-row accent">
                        <span className="ex-info-lbl">Forslag i dag</span>
                        <span>{sug.text}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div className="set-grid head">
                <span>Sæt</span>
                <span>{timed ? 'Vægt' : 'Kg'}</span>
                <span>{timed ? 'Sek.' : 'Reps'}</span>
                <span />
              </div>
              {sets.map((s) => (
                <SetRow
                  key={s.setNo}
                  s={s}
                  pr={isPR(s, prev.get(it.exerciseId))}
                  onChange={(patch) => updateSet(log.id, iid, s.setNo, patch)}
                  onToggle={() => {
                    const nowDone = !s.done
                    updateSet(log.id, iid, s.setNo, { done: nowDone })
                    if (nowDone && it.restSec) setRest({ end: Date.now() + it.restSec * 1000, total: it.restSec })
                    if (!nowDone) setRest(null)
                  }}
                />
              ))}
              <div className="ex-foot">
                {isBarbell(ex) && w != null && w >= 20 && <PlateBar total={w} />}
                <div>
                  <button className="btn quiet sm" onClick={() => addSet(log.id, iid)}>
                    <Icon name="plus" size={16} />
                    Tilføj sæt
                  </button>
                  {free && !sets.some((x) => x.done) && (
                    <button className="btn quiet sm" onClick={() => removeExerciseFromLog(log.id, iid)}>
                      <Icon name="trash" size={16} />
                      Fjern øvelse
                    </button>
                  )}
                </div>
              </div>
            </section>
          )
        })}
        {free && day.items.length > 0 && (
          <button className="btn ghost lg" onClick={() => setPicker(true)}>
            <Icon name="plus" size={18} />
            Tilføj øvelse
          </button>
        )}
        <section className="panel stack">
          <label className="field">
            <span>Kommentar til {site.trainerName} <span className="hint">valgfri</span></span>
            <textarea id={`wo-comment-${log.id}`} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Fx hvordan det føltes, eller hvis noget gjorde ondt" />
          </label>
          <button className="btn lg block" onClick={finish} disabled={doneCount === 0}>
            Afslut pas
          </button>
        </section>
      </div>
      {picker && (
        <Modal title="Tilføj øvelse" onClose={() => setPicker(false)} wide footer={<button className="btn" onClick={() => setPicker(false)}>Færdig</button>}>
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
      {rest && <RestTimer rest={rest} onChange={setRest} startedAt={log.startedAt} done={doneCount} total={total} />}
    </>
  )
}

/** Ruller til næste øvelse, når den forrige er færdig */
function ScrollToCurrent({ id }: { id: string | null }) {
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!id) return
    const t = window.setTimeout(() => {
      // Flyt ikke siden, mens man skriver i et felt
      const a = document.activeElement
      if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      document.getElementById(`ex-${id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }, 350)
    return () => window.clearTimeout(t)
  }, [id])
  return null
}

function SetRow({ s, pr, onChange, onToggle }: { s: LoggedSet; pr: boolean; onChange: (p: { weight?: number | null; reps?: number | null }) => void; onToggle: () => void }) {
  const toNum = (v: string) => (v === '' ? null : Number(v.replace(',', '.')))
  return (
    <div className={`set-grid ${s.done ? 'is-done' : ''}`}>
      <span className="set-no">{pr ? <span className="pr">PR</span> : s.setNo}</span>
      <input
        id={`w-${s.itemId}-${s.setNo}`}
        inputMode="decimal"
        aria-label={`Vægt, sæt ${s.setNo}`}
        value={s.weight == null ? '' : String(s.weight).replace('.', ',')}
        placeholder="–"
        onChange={(e) => onChange({ weight: toNum(e.target.value) })}
      />
      <input id={`r-${s.itemId}-${s.setNo}`} inputMode="numeric" aria-label={`Gentagelser, sæt ${s.setNo}`} value={s.reps ?? ''} onChange={(e) => onChange({ reps: toNum(e.target.value) })} />
      <button className="set-check" aria-pressed={s.done} aria-label={s.done ? 'Fortryd sæt' : 'Sæt færdigt'} onClick={onToggle}>
        <Icon name="check" size={22} />
      </button>
    </div>
  )
}

function RestTimer(props: { rest: { end: number; total: number }; onChange: (r: { end: number; total: number } | null) => void; startedAt: string; done: number; total: number }) {
  const { rest, onChange } = props
  const [now, setNow] = useState(Date.now())
  const buzzed = useRef(false)
  useEffect(() => {
    buzzed.current = false
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [rest.end])
  const left = Math.max(0, Math.ceil((rest.end - now) / 1000))
  useEffect(() => {
    if (left === 0 && !buzzed.current) {
      buzzed.current = true
      try {
        navigator.vibrate?.([200, 100, 200])
      } catch {
        /* ikke understøttet */
      }
    }
  }, [left])
  const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
  const elapsed = Math.max(0, Math.floor((now - new Date(props.startedAt).getTime()) / 1000))
  return (
    <div className={`rest ${left === 0 ? 'ready' : ''}`} role="timer" aria-live="off">
      <div>
        <span className="rest-lbl">Tid</span>
        <b className="big-num" style={{ display: 'block', fontSize: '1.3rem' }}>{mmss(elapsed)}</b>
      </div>
      <div style={{ textAlign: 'center' }}>
        <span className="rest-lbl">{left === 0 ? 'Klar til næste sæt' : 'Pause'}</span>
        <div className="rest-time">{mmss(left)}</div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <span className="rest-lbl">Sæt</span>
        <b className="big-num" style={{ display: 'block', fontSize: '1.3rem' }}>
          {props.done}/{props.total}
        </b>
      </div>
      <div className="rest-btns">
        <button onClick={() => onChange({ ...rest, end: rest.end - 15000 })} aria-label="15 sekunder kortere">−15 s</button>
        <button onClick={() => onChange({ ...rest, end: Math.max(Date.now(), rest.end) + 15000 })} aria-label="15 sekunder længere">+15 s</button>
        <button className="primary" onClick={() => onChange(null)}>{left === 0 ? 'Luk' : 'Spring over'}</button>
      </div>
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
const READINESS: { k: 'sleep' | 'energy' | 'soreness'; label: string; words: string[]; invert?: boolean }[] = [
  { k: 'sleep', label: 'Søvn i nat', words: ['Meget dårlig', 'Dårlig', 'OK', 'God', 'Rigtig god'] },
  { k: 'energy', label: 'Energi lige nu', words: ['Helt flad', 'Træt', 'OK', 'Frisk', 'Fuld af energi'] },
  // Høj ømhed er ikke godt, så skalaen farves omvendt
  { k: 'soreness', label: 'Ømhed i musklerne', words: ['Ingen', 'Lidt', 'Noget', 'Meget', 'Rigtig øm'], invert: true },
]

/** Farve for et svar: 1-2 dårligt, 3 neutralt, 4-5 godt (omvendt for ømhed) */
const tone = (n: number, invert?: boolean) => {
  const v = invert ? 6 - n : n
  return v <= 2 ? 'low' : v === 3 ? 'mid' : 'high'
}

function ReadinessCheck({ logId }: { logId: string }) {
  const [r, setR] = useState({ sleep: 0, energy: 0, soreness: 0 })
  const missing = READINESS.filter((x) => !r[x.k]).length
  return (
    <section className="panel stack readiness">
      <div className="row-between">
        <h3>Hvordan har du det i dag?</h3>
        <button className="btn quiet sm" onClick={() => setReadiness(logId, { sleep: 3, energy: 3, soreness: 3 })}>Spring over</button>
      </div>
      {READINESS.map(({ k, label, words, invert }) => (
        <fieldset key={k} className="rd-row">
          <legend className="row-between small">
            <b>{label}</b>
            <span className="rd-word" aria-live="polite">{r[k] ? words[r[k] - 1] : ''}</span>
          </legend>
          <div className="scale" role="radiogroup" aria-label={label}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={r[k] === n} aria-label={`${n}: ${words[n - 1]}`} data-tone={tone(n, invert)} onClick={() => setR({ ...r, [k]: n })}>
                {n}
              </button>
            ))}
          </div>
          <span className="rd-ends small muted">
            <span>{words[0]}</span>
            <span>{words[4]}</span>
          </span>
        </fieldset>
      ))}
      <div className="rd-foot">
        <button className="btn" disabled={missing > 0} onClick={() => setReadiness(logId, r)}>
          Gem dagsform
        </button>
        {missing > 0 && <span className="small muted">Vælg et svar i {missing === 3 ? 'hver række' : missing === 1 ? 'den sidste række' : `${missing} rækker mere`}.</span>}
      </div>
    </section>
  )
}

/** Dagsformen foldet sammen, når den er gemt */
function ReadinessSummary({ r }: { r: { sleep: number; energy: number; soreness: number } }) {
  return (
    <div className="rd-summary" aria-label="Dagsform">
      <Icon name="heart" size={18} />
      <span className="small">Dagsform</span>
      {READINESS.map(({ k, label, words, invert }) => (
        <span key={k} className="rd-chip" data-tone={tone(r[k], invert)}>
          {label.split(' ')[0]}: {words[r[k] - 1] ?? r[k]}
        </span>
      ))}
    </div>
  )
}

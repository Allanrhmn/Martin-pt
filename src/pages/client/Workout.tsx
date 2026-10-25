import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { FREE, addExerciseToLog, addSet, discardWorkout, exerciseMap, finishWorkout, readinessScore, removeExerciseFromLog, setReadiness, updateSet } from '../../data/api'
import type { LoggedSet, ProgramDay, Profile } from '../../data/types'
import { ExerciseBrowser } from '../admin/Library'
import { PageHead } from '../../components/Shell'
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
          <button className="btn" onClick={() => nav('kunde')}>
            Til overblikket
          </button>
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
      <PageHead
        title={day.name}
        back={{ label: 'Hjem', onClick: () => nav('kunde') }}
        sub={`${doneCount} af ${total} sæt gennemført`}
        actions={
          <ConfirmButton
            onConfirm={() => {
              discardWorkout(log.id)
              nav('kunde')
            }}
            confirmText="Slet passet"
          >
            Annuller pas
          </ConfirmButton>
        }
      />
      <div className="wo-progress" style={{ marginBottom: 18 }} aria-hidden="true">
        <div style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }} />
      </div>
      <div className="stack" style={{ paddingBottom: rest ? 170 : 0 }}>
        {!log.readiness && doneCount === 0 && <ReadinessCheck logId={log.id} />}
        {log.readiness && readinessScore(log.readiness) <= 2.5 && doneCount < 3 && (
          <div className="notice">
            <Icon name="heart" size={20} />
            <span>Din dagsform er lav i dag. Gå gerne lidt ned i vægt, og stop hellere et sæt før end at presse på. {site.trainerName} kan se din dagsform.</span>
          </div>
        )}
        {free && day.items.length === 0 && (
          <Empty icon="dumbbell">
            Tilføj den første øvelse, du vil lave.
            <button className="btn" onClick={() => setPicker(true)}>
              <Icon name="plus" size={18} />
              Tilføj øvelse
            </button>
          </Empty>
        )}
        {doneCount === 0 && day.items.length > 0 && (
          <div className="guide">
            <Icon name="check" size={18} />
            <span>Ret vægt og reps, hvis du lavede noget andet, og tryk på fluebenet, når sættet er lavet. Pausen starter af sig selv.</span>
          </div>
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
                  {last.length > 0 && (
                    <p className="tip">
                      <Icon name="clock" size={16} />
                      Sidst: {last[0]!.weight != null ? `${fmtKg(last[0]!.weight)} × ` : ''}
                      {last.map((s) => s.reps).join(', ')}
                      {timed ? ' sek.' : ''}
                    </p>
                  )}
                  {sug && (
                    <p className="tip accent">
                      <Icon name="trophy" size={16} />
                      {sug.text}
                    </p>
                  )}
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
            <Icon name="arrow-right" size={20} />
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
function ReadinessCheck({ logId }: { logId: string }) {
  const [r, setR] = useState({ sleep: 0, energy: 0, soreness: 0 })
  const rows: [keyof typeof r, string, string, string][] = [
    ['sleep', 'Søvn i nat', 'Dårlig', 'Rigtig god'],
    ['energy', 'Energi lige nu', 'Træt', 'Fuld af energi'],
    ['soreness', 'Ømhed i musklerne', 'Ingen', 'Meget øm'],
  ]
  const ready = r.sleep && r.energy && r.soreness
  return (
    <section className="panel stack readiness">
      <div className="row-between">
        <h3>Hvordan har du det i dag?</h3>
        <button className="btn quiet sm" onClick={() => setReadiness(logId, { sleep: 3, energy: 3, soreness: 3 })}>Spring over</button>
      </div>
      {rows.map(([k, label, lo, hi]) => (
        <div key={k} className="stack" style={{ gap: 6 }}>
          <span className="row-between small">
            <b>{label}</b>
            <span className="muted">1 = {lo} · 5 = {hi}</span>
          </span>
          <div className="scale" role="group" aria-label={label}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-pressed={r[k] === n} onClick={() => setR({ ...r, [k]: n })}>
                {n}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button className="btn" disabled={!ready} onClick={() => setReadiness(logId, r)}>
        Gem dagsform
      </button>
    </section>
  )
}

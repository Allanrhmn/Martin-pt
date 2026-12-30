import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from '../../router'
import { flush, useDb, useSaveState } from '../../data/store'
import { MAX_VIDEO_MB, removeExerciseVideo, uploadExerciseVideo, autosaveProgram, clientSees, deleteExercise, deleteProgram, emptyProgram, exerciseInUse, exerciseMap, publishEdit, publishProgram, sameProgram, saveExercise, saveProgram, workingCopy } from '../../data/api'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup, type Program } from '../../data/types'
import { PageHead } from '../../components/Shell'
import { ConfirmButton, Empty, Field, DurationInput, MG, Modal, NumInput, RestInput, Spinner, useToast } from '../../components/ui'
import { Icon } from '../../components/icons'
import { ExerciseArt, ExerciseInfo } from '../../components/exercise'
import { Credits } from '../../components/Credits'
import { bg, groupPhoto } from '../../lib/images'
import { dateLong, uid, duration } from '../../lib/util'
import { HOME_EQUIPMENT, estimatedMinutes, fmtDuration, isTimed, repsRange } from '../../lib/training'

// ---------- Øvelsesbibliotek ----------

const blankExercise = (): Omit<Exercise, 'id'> & { id?: string } => ({ name: '', group: 'Ben', equipment: '', videoUrl: '', notes: '' })

/** Søg i navn, udstyr og muskler */
const matches = (e: Exercise, q: string) => !q || `${e.name} ${e.equipment} ${e.group} ${e.muscle ?? ''} ${(e.secondary ?? []).join(' ')}`.toLowerCase().includes(q)

export function ExerciseLibrary() {
  const db = useDb()
  const toast = useToast()
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const [muscle, setMuscle] = useState<string | null>(null)
  const [equip, setEquip] = useState<string | null>(null)
  const [home, setHome] = useState(false)
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(48)
  const [edit, setEdit] = useState<(Omit<Exercise, 'id'> & { id?: string }) | null>(null)
  const search = q.trim().toLowerCase()
  const inGroup = db.exercises.filter((e) => !group || e.group === group)
  const muscles = [...new Set(inGroup.map((e) => e.muscle ?? e.group))].sort((a, b) => a.localeCompare(b, 'da'))
  const equipment = [...new Set(inGroup.map((e) => e.equipment))].sort((a, b) => a.localeCompare(b, 'da'))
  const list = db.exercises
    .filter((e) => (!group || e.group === group) && (!muscle || (e.muscle ?? e.group) === muscle) && (!equip || e.equipment === equip) && (!home || HOME_EQUIPMENT.has(e.equipment)) && matches(e, search))
    .sort((a, b) => MUSCLE_GROUPS.indexOf(a.group) - MUSCLE_GROUPS.indexOf(b.group) || a.name.localeCompare(b.name, 'da'))
  const count = (g: MuscleGroup) => db.exercises.filter((e) => e.group === g).length
  const pickGroup = (g: MuscleGroup | null) => {
    setGroup(g)
    setMuscle(null)
    setEquip(null)
    setLimit(48)
  }
  return (
    <>
      <PageHead
        title="Øvelser"
        sub={`${db.exercises.length} øvelser`}
        actions={
          <button className="btn" onClick={() => setEdit({ ...blankExercise(), group: group ?? 'Ben' })}>
            <Icon name="plus" size={18} />
            Egen øvelse
          </button>
        }
      />
      <div className="stack">
        <div className="search" style={{ maxWidth: 420 }}>
          <Icon name="search" size={18} />
          <input id="ex-search" placeholder="Søg fx squat, håndvægte eller baglår" value={q} onChange={(e) => (setQ(e.target.value), setLimit(48))} />
        </div>
        {(group || search) && (
          <button type="button" className="toggle sm" aria-pressed={home} onClick={() => setHome(!home)} style={{ alignSelf: 'flex-start' }}>
            <Icon name="home" size={14} />
            Kan laves hjemme
          </button>
        )}
        {!group && !search ? (
          <div className="group-grid big">
            {MUSCLE_GROUPS.map((g) => (
              <button key={g} className="group-tile" style={bg(groupPhoto(g))} onClick={() => pickGroup(g)}>
                <b>{g}</b>
                <span className="small">{count(g)} øvelser</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="chips-scroll">
              <button className="toggle" aria-pressed={!group} onClick={() => pickGroup(null)}>
                <Icon name="chevron-left" size={14} />
                Alle grupper
              </button>
              {MUSCLE_GROUPS.map((g) => (
                <button key={g} className="toggle" aria-pressed={group === g} onClick={() => pickGroup(g)}>
                  {g} <span className="muted">{count(g)}</span>
                </button>
              ))}
            </div>
            {group && muscles.length > 1 && (
              <div className="filter-row">
                <span className="label">Muskel</span>
                <div className="chips-scroll">
                  <button className="toggle sm" aria-pressed={!muscle} onClick={() => setMuscle(null)}>Alle</button>
                  {muscles.map((m) => (
                    <button key={m} className="toggle sm" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {group && equipment.length > 1 && (
              <div className="filter-row">
                <span className="label">Udstyr</span>
                <div className="chips-scroll">
                  <button className="toggle sm" aria-pressed={!equip} onClick={() => setEquip(null)}>Alle</button>
                  {equipment.map((m) => (
                    <button key={m} className="toggle sm" aria-pressed={equip === m} onClick={() => setEquip(equip === m ? null : m)}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="small muted">{list.length} øvelser</p>
            {list.length === 0 ? (
              <Empty icon="search">Ingen øvelser matcher.</Empty>
            ) : (
              <div className="ex-grid">
                {list.slice(0, limit).map((e) => (
                  <button key={e.id} className="ex-card-btn glass" onClick={() => setEdit({ ...e })}>
                    <ExerciseArt ex={e} size={84} />
                    <span className="grow" style={{ minWidth: 0 }}>
                      <b style={{ display: 'block' }}>{e.name}</b>
                      <span className="small muted" style={{ display: 'block' }}>
                        {e.muscle ?? e.group}, {e.equipment}
                      </span>
                      <span className="row" style={{ gap: 4, marginTop: 6 }}>
                        {(e.videoUrl || e.videoFile) && <span className="pill accent"><Icon name="video" size={12} />Video</span>}
                        {e.notes && <span className="pill"><Icon name="note" size={12} />Noter</span>}
                        {!e.slug && <span className="pill">Egen</span>}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {list.length > limit && (
              <button className="btn ghost" style={{ alignSelf: 'center' }} onClick={() => setLimit(limit + 48)}>
                Vis flere ({list.length - limit} tilbage)
              </button>
            )}
          </>
        )}
      </div>
      <Credits />
      {edit && (
        <ExerciseModal
          value={edit}
          onClose={() => setEdit(null)}
          onSave={(v) => {
            saveExercise(v)
            setEdit(null)
            toast('Øvelsen er gemt')
          }}
          onDelete={
            edit.id && !edit.slug
              ? () => {
                  deleteExercise(edit.id!)
                  setEdit(null)
                  toast('Øvelsen er slettet')
                }
              : undefined
          }
          usedIn={edit.id ? new Set(exerciseInUse(db, edit.id).map((p) => p.editOf ?? p.id)).size : 0}
        />
      )}
    </>
  )
}

function ExerciseModal(props: {
  value: Omit<Exercise, 'id'> & { id?: string }
  onClose: () => void
  onSave: (v: Omit<Exercise, 'id'> & { id?: string }) => void
  onDelete?: () => void
  usedIn: number
}) {
  const [v, setV] = useState(props.value)
  const badUrl = v.videoUrl && !/^https?:\/\//.test(v.videoUrl)
  const fromLibrary = !!v.slug
  return (
    <Modal
      title={fromLibrary ? v.name : v.id ? 'Ret egen øvelse' : 'Ny egen øvelse'}
      onClose={props.onClose}
      wide={fromLibrary}
      footer={
        <>
          {props.onDelete && (
            <span style={{ marginRight: 'auto' }}>
              <ConfirmButton onConfirm={props.onDelete} confirmText={props.usedIn ? `Bruges i ${props.usedIn} programmer. Slet alligevel` : 'Slet øvelsen'}>
                Slet
              </ConfirmButton>
            </span>
          )}
          <button className="btn ghost" onClick={props.onClose}>
            Annuller
          </button>
          <button className="btn" disabled={!v.name.trim() || !!badUrl} onClick={() => props.onSave({ ...v, name: v.name.trim() })}>
            Gem
          </button>
        </>
      }
    >
      {fromLibrary ? (
        <ExerciseInfo ex={{ ...(v as Exercise), notes: '', videoFile: undefined }} />
      ) : (
        <>
          <Field label="Navn">
            <input id="exm-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoFocus />
          </Field>
          <div className="fields">
            <Field label="Muskelgruppe">
              <select id="exm-group" value={v.group} onChange={(e) => setV({ ...v, group: e.target.value as MuscleGroup })}>
                {MUSCLE_GROUPS.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Field>
            <Field label="Udstyr">
              <input id="exm-eq" value={v.equipment} onChange={(e) => setV({ ...v, equipment: e.target.value })} placeholder="Fx Vægtstang" />
            </Field>
          </div>
        </>
      )}
      <div className="q-block" style={{ paddingTop: fromLibrary ? 18 : 0, borderTop: fromLibrary ? '1px solid var(--line)' : 0 }}>
        {fromLibrary && <h3>Dine tilføjelser</h3>}
        <VideoUpload exerciseId={v.id ?? 'ny'} url={v.videoFile} onChange={(url) => setV({ ...v, videoFile: url })} />
        <Field label="Link til video" hint="valgfrit, fx en YouTube-video der ikke er offentlig">
          <input id="exm-url" value={v.videoUrl} onChange={(e) => setV({ ...v, videoUrl: e.target.value.trim() })} placeholder="https://youtu.be/…" inputMode="url" />
        </Field>
        {badUrl && <p className="error">Linket skal starte med https://</p>}
        <Field label="Teknik-noter" hint="vises for kunden under øvelsen">
          <textarea id="exm-notes" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="Fx hvad kunden skal mærke efter, og typiske fejl" />
        </Field>
      </div>
    </Modal>
  )
}

// ---------- Programskabeloner ----------

export function TemplateList() {
  const db = useDb()
  const { nav } = useRouter()
  const [q, setQ] = useState('')
  const all = db.programs.filter((p) => p.isTemplate).sort((a, b) => a.name.localeCompare(b.name, 'da'))
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  // Søger i navn, dagenes navne og øvelserne i programmet
  const haystack = (p: Program) => {
    const exs = new Map(db.exercises.map((e) => [e.id, e.name]))
    return [p.name, ...p.days.map((d) => d.name), ...p.days.flatMap((d) => d.items.map((i) => exs.get(i.exerciseId) ?? ''))].join(' ').toLowerCase()
  }
  const templates = words.length ? all.filter((p) => { const h = haystack(p); return words.every((w) => h.includes(w)) }) : all
  const usage = (id: string) => db.programs.filter((p) => p.fromTemplateId === id).length
  return (
    <>
      <PageHead
        title="Programmer"
        actions={
          <button
            className="btn"
            onClick={() => {
              const p = emptyProgram(null)
              p.name = 'Ny skabelon'
              saveProgram(p)
              nav(`admin/programmer/${p.id}`)
            }}
          >
            Ny skabelon
          </button>
        }
      />
      {all.length > 0 && (
        <div className="search" style={{ maxWidth: 420, marginBottom: 16 }}>
          <Icon name="search" size={18} />
          <input type="search" aria-label="Søg i programmer" placeholder="Søg fx full body, hjemme eller squat" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      <section className="panel tight">
        {all.length === 0 ? (
          <Empty>Ingen skabeloner endnu.</Empty>
        ) : templates.length === 0 ? (
          <Empty icon="search">Ingen programmer matcher “{q.trim()}”.</Empty>
        ) : (
          <ul className="list">
            {templates.map((t) => (
              <li key={t.id} className="hover">
                <button className="rowlink" onClick={() => nav(`admin/programmer/${t.id}`)}>
                  <span className="tile-ico accent"><Icon name="clipboard" /></span>
                  <span className="grow">
                    <b>{t.name}</b>
                    <span className="small muted" style={{ display: 'block' }}>
                      {t.days.length} dage, {t.weeks} uger, {t.days.map((d) => `${d.name.split('·')[0]!.trim()} ca. ${duration(estimatedMinutes(d))}`).join(', ')}
                    </span>
                  </span>
                  <span className="pill">{usage(t.id)} kunder</span>
                  <Icon name="chevron-right" className="muted" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

// ---------- Programredigering ----------

export function ProgramEditorPage({ programId }: { programId: string }) {
  const db = useDb()
  const { nav } = useRouter()
  const found = db.programs.find((p) => p.id === programId)
  const original = found?.editOf ? db.programs.find((p) => p.id === found.editOf) : found
  if (!original) return <Empty>Programmet findes ikke længere.</Empty>
  return <ProgramEditor key={original.id} original={original} onDone={() => nav(original.clientId ? `admin/kunder/${original.clientId}/program` : 'admin/programmer')} />
}

function ProgramEditor({ original, onDone }: { original: Program; onDone: () => void }) {
  const db = useDb()
  const toast = useToast()
  const exs = exerciseMap(db)
  const [p, setP] = useState<Program>(() => workingCopy(db, original))
  const [pick, setPick] = useState<string | null>(null)
  const [active, setActive] = useState<string>(original.days[0]?.id ?? '')
  const wide = useWide()
  const activeDay = p.days.find((d) => d.id === active) ?? p.days[0]
  const addTo = (dayId: string, ex: Exercise) => {
    const di = p.days.findIndex((d) => d.id === dayId)
    if (di < 0) return
    const cardio = ex.group === 'Kondition'
    const timed = cardio || /plank|planke|hold|wall sit|hang/i.test(ex.name)
    setDay(di, (d) => ({ ...d, items: [...d.items, { id: uid('pi'), exerciseId: ex.id, sets: cardio ? 1 : 3, reps: cardio ? '10 min.' : timed ? '30 sek.' : '8–10', load: '', restSec: ex.group === 'Ben' || ex.group === 'Baller og hofter' ? 120 : 90, note: '' }] }))
    toast(`${ex.name} tilføjet til ${p.days[di]!.name}`)
  }
  const client = original.clientId ? db.profiles.find((c) => c.id === original.clientId) : null
  const { store, discard, waiting } = useAutosave(p)
  const [opened] = useState(p)
  // Kan kunden se programmet, er det udgivne udgangspunktet. Ellers er det programmet, som det så ud, da siden blev åbnet.
  const live = clientSees(original)
  const base = live ? original : opened
  const changed = !sameProgram(p, base)

  const setDay = (di: number, fn: (d: Program['days'][number]) => Program['days'][number]) => setP({ ...p, days: p.days.map((d, i) => (i === di ? fn(d) : d)) })
  const moveItem = (di: number, ii: number, dir: -1 | 1) =>
    setDay(di, (d) => {
      const items = d.items.slice()
      const j = ii + dir
      if (j < 0 || j >= items.length) return d
      ;[items[ii], items[j]] = [items[j]!, items[ii]!]
      return { ...d, items }
    })

  const first = client?.name.split(' ')[0] ?? 'Kunden'
  const close = () => {
    store()
    onDone()
  }
  const finish = () => {
    if (changed) toast(!client ? 'Skabelonen er gemt' : live ? `Gemt. ${first} kan ikke se ændringerne endnu` : `Gemt som kladde. ${first} kan ikke se det endnu`)
    close()
  }
  const publish = () => {
    store()
    if (live) publishEdit(original.id)
    else publishProgram(original.id)
    toast(live ? `${first} kan nu se ændringerne` : `${first} kan nu se programmet`)
    onDone()
  }
  const publishButton = client && (!live || changed) && (
    <button className="btn" onClick={publish}>
      {live ? 'Udgiv ændringerne' : `Giv ${first} adgang`}
    </button>
  )

  return (
    <>
      <PageHead
        title={p.isTemplate ? 'Skabelon' : `Program til ${client?.name ?? ''}`}
        back={{ label: client ? client.name : 'Alle skabeloner', onClick: close }}
        sub={
          <>
            {original.draft && <span className="pill warn" style={{ marginRight: 8 }}>Kladde, {first} kan ikke se det</span>}
            {live && changed && <span className="pill warn" style={{ marginRight: 8 }}>{first} kan ikke se ændringerne endnu</span>}
            Oprettet {dateLong(original.createdAt)}
          </>
        }
        actions={
          <>
            <ConfirmButton
              onConfirm={() => {
                discard()
                deleteProgram(original.id)
                toast('Programmet er slettet')
                onDone()
              }}
              confirmText="Slet programmet"
            >
              Slet
            </ConfirmButton>
            {changed && (
              <ConfirmButton className="btn ghost" onConfirm={() => setP(structuredClone({ ...p, name: base.name, description: base.description, weeks: base.weeks, progression: base.progression, days: base.days }))} confirmText="Fortryd alt">
                Fortryd ændringer
              </ConfirmButton>
            )}
            <button className={publishButton ? 'btn ghost' : 'btn'} onClick={finish}>
              Færdig
            </button>
            {publishButton}
          </>
        }
      />
      <div className="builder">
      <div className="builder-main stack-lg">
        <section className="panel stack">
          <div className="fields" style={{ gridTemplateColumns: 'minmax(0, 3fr) minmax(90px, 1fr)' }}>
            <Field label="Navn">
              <input id="pe-name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
            </Field>
            <Field label="Uger">
              <NumInput id="pe-weeks" min={1} max={52} fallback={4} value={p.weeks} onValue={(n) => setP({ ...p, weeks: Math.round(n) })} />
            </Field>
          </div>
          <Field label="Beskrivelse til kunden">
            <textarea id="pe-desc" rows={2} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} />
          </Field>
          <Field label="Progression" hint="hvordan kunden skal gå op i vægt">
            <textarea id="pe-prog" rows={2} value={p.progression} onChange={(e) => setP({ ...p, progression: e.target.value })} />
          </Field>
        </section>

        {p.days.map((day, di) => (
          <section className={`panel tight day-panel ${wide && activeDay?.id === day.id ? 'active' : ''}`} key={day.id} onClickCapture={() => setActive(day.id)}>
            <div className="panel-head">
              <input id={`pe-day-${day.id}`} value={day.name} onChange={(e) => setDay(di, (d) => ({ ...d, name: e.target.value }))} style={{ maxWidth: 320, fontWeight: 700 }} aria-label="Dagens navn" />
              <span className="row">
                {wide && activeDay?.id === day.id && <span className="pill solid">Øvelser tilføjes her</span>}
                <span className="small muted">ca. {duration(estimatedMinutes(day))}</span>
                {p.days.length > 1 && (
                  <ConfirmButton onConfirm={() => setP({ ...p, days: p.days.filter((_, i) => i !== di) })} confirmText="Fjern dagen">
                    Fjern dag
                  </ConfirmButton>
                )}
              </span>
            </div>
            {day.items.length > 0 && (
              <div className="editor-head label">
                <span>Øvelse</span>
                <span>Sæt</span>
                <span>Reps / tid</span>
                <span>Vægt</span>
                <span>Pause</span>
                <span />
              </div>
            )}
            {day.items.map((it, ii) => {
              const ex = exs.get(it.exerciseId)
              const upd = (patch: Partial<typeof it>) => setDay(di, (d) => ({ ...d, items: d.items.map((x, k) => (k === ii ? { ...x, ...patch } : x)) }))
              return (
                <div className="editor-item" key={it.id}>
                  <div className="exname">
                    <span className="exname-top">
                      <ExerciseArt ex={ex} size={64} />
                      <span className="stack" style={{ gap: 4, minWidth: 0 }}>
                        <b className="small">{ex?.name ?? 'Slettet øvelse'}</b>
                        {ex && <MG group={ex.group} />}
                      </span>
                    </span>
                    <input id={`pe-note-${it.id}`} value={it.note} onChange={(e) => upd({ note: e.target.value })} placeholder="Note til øvelsen (valgfri)" style={{ marginTop: 4, fontSize: '0.82rem' }} />
                  </div>
                  <label>
                    <span className="mini">Sæt</span>
                    <NumInput id={`pe-sets-${it.id}`} min={1} max={10} fallback={3} value={it.sets} onValue={(n) => upd({ sets: Math.round(n) })} className="mono" />
                  </label>
                  <label>
                    <span className="mini">{isTimed(it) ? 'Tid pr. sæt' : 'Reps'}</span>
                    {isTimed(it) ? (
                      <DurationInput id={`pe-reps-${it.id}`} label="Tid pr. sæt" max={3 * 3600} value={repsRange(it.reps)[1] || 30} onValue={(n) => upd({ reps: fmtDuration(n) })} />
                    ) : (
                      <input id={`pe-reps-${it.id}`} value={it.reps} onChange={(e) => upd({ reps: e.target.value })} className="mono" placeholder="8–10" />
                    )}
                    <button type="button" className="mode-link" onClick={() => upd(isTimed(it) ? { reps: '8–10' } : { reps: ex?.group === 'Kondition' ? '10 min.' : '30 sek.' })}>
                      <Icon name={isTimed(it) ? 'dumbbell' : 'clock'} size={13} />
                      {isTimed(it) ? 'Brug reps' : 'Brug tid'}
                    </button>
                  </label>
                  <label>
                    <span className="mini">Vægt</span>
                    <input id={`pe-load-${it.id}`} value={it.load} onChange={(e) => upd({ load: e.target.value })} className="mono" placeholder={isTimed(it) ? 'Valgfri' : '40 kg'} />
                  </label>
                  <label>
                    <span className="mini">Pause</span>
                    <RestInput id={`pe-rest-${it.id}`} value={it.restSec} onValue={(n) => upd({ restSec: n })} />
                  </label>
                  <span className="row tools" style={{ gap: 2, flexWrap: 'nowrap' }}>
                    <button className="icon-btn sm" onClick={() => moveItem(di, ii, -1)} aria-label="Flyt op" disabled={ii === 0}>
                      <Icon name="arrow-up" size={16} />
                    </button>
                    <button className="icon-btn sm" onClick={() => moveItem(di, ii, 1)} aria-label="Flyt ned" disabled={ii === day.items.length - 1}>
                      <Icon name="arrow-down" size={16} />
                    </button>
                    <button className="icon-btn sm" onClick={() => setDay(di, (d) => ({ ...d, items: d.items.filter((_, k) => k !== ii) }))} aria-label="Fjern øvelse">
                      <Icon name="trash" size={16} />
                    </button>
                  </span>
                </div>
              )
            })}
            {day.items.length === 0 && <p className="small muted" style={{ padding: '14px 18px 0' }}>Ingen øvelser endnu. {wide ? 'Vælg en muskelgruppe til højre.' : 'Tryk “Tilføj øvelse”.'}</p>}
            <div style={{ padding: '12px 14px' }}>
              <button
                className="btn ghost sm"
                onClick={() => {
                  setActive(day.id)
                  if (wide) document.getElementById('lib-q')?.focus()
                  else setPick(day.id)
                }}
              >
                <Icon name="plus" size={16} />
                Tilføj øvelse
              </button>
            </div>
          </section>
        ))}
        <div className="row-between">
          <button className="btn ghost" onClick={() => setP({ ...p, days: [...p.days, { id: uid('pd'), name: `Dag ${String.fromCharCode(65 + p.days.length)}`, items: [] }] })}>
            Tilføj dag
          </button>
          <button className="btn ghost" onClick={finish}>
            Færdig
          </button>
        </div>
      </div>
      {wide && activeDay && (
        <aside className="builder-lib glass">
          <ExerciseBrowser
            dayName={activeDay.name}
            days={p.days}
            activeId={activeDay.id}
            onDay={setActive}
            inDay={activeDay.items.map((i) => i.exerciseId)}
            onPick={(ex) => addTo(activeDay.id, ex)}
          />
        </aside>
      )}
      </div>
      {changed && (
        <div className="save-bar" role="status">
          <SaveText waiting={waiting} kind={!client ? 'skabelon' : live ? 'udgivet' : 'kladde'} />
          {publishButton ? React.cloneElement(publishButton, { className: 'btn sm' }) : <button className="btn sm" onClick={finish}>Færdig</button>}
        </div>
      )}
      {pick && !wide && (
        <Modal title="Tilføj øvelse" onClose={() => setPick(null)} wide footer={<button className="btn" onClick={() => setPick(null)}>Færdig</button>}>
          <ExerciseBrowser
            dayName={p.days.find((d) => d.id === pick)?.name ?? ''}
            days={p.days}
            activeId={pick}
            onDay={setPick}
            inDay={p.days.find((d) => d.id === pick)?.items.map((i) => i.exerciseId) ?? []}
            onPick={(ex) => addTo(pick, ex)}
          />
        </Modal>
      )}
    </>
  )
}

/** Gemmer programmet lidt efter hver ændring, og straks når siden forlades eller genindlæses */
function useAutosave(p: Program) {
  const latest = useRef(p)
  const saved = useRef(p)
  const off = useRef(false)
  latest.current = p
  const store = () => {
    if (off.current || latest.current === saved.current) return
    saved.current = latest.current
    autosaveProgram(latest.current)
  }
  useEffect(() => {
    if (p === saved.current) return
    const t = window.setTimeout(store, 700)
    return () => window.clearTimeout(t)
  }, [p])
  useEffect(() => {
    const leave = () => (store(), void flush())
    const hide = () => document.visibilityState === 'hidden' && leave()
    window.addEventListener('beforeunload', leave)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('beforeunload', leave)
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hide)
      store()
    }
  }, [])
  // discard: programmet er slettet og må ikke gemmes igen, når siden lukker
  return { store, discard: () => void (off.current = true), waiting: p !== saved.current }
}

function SaveText({ waiting, kind }: { waiting: boolean; kind: 'skabelon' | 'udgivet' | 'kladde' }) {
  const state = useSaveState()
  return (
    <span className="grow">
      {state === 'error' ? 'Ikke gemt på nettet endnu, prøver igen' : waiting || state === 'saving' ? 'Gemmer…' : kind === 'kladde' ? 'Gemt som kladde' : kind === 'udgivet' ? 'Gemt, ikke udgivet' : 'Gemt'}
    </span>
  )
}

/** Bred skærm: biblioteket står ved siden af programmet */
function useWide() {
  const q = '(min-width: 1180px)'
  const [wide, setWide] = useState(() => window.matchMedia?.(q).matches ?? false)
  useEffect(() => {
    const m = window.matchMedia?.(q)
    if (!m) return
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

export function ExerciseBrowser(props: {
  dayName: string
  days: Program['days']
  activeId: string
  onDay: (id: string) => void
  inDay: string[]
  onPick: (e: Exercise) => void
}) {
  const db = useDb()
  const [group, setGroupRaw] = useState<MuscleGroup | null>(null)
  const [muscle, setMuscle] = useState<string | null>(null)
  const [equip, setEquip] = useState<string | null>(null)
  const setGroup = (g: MuscleGroup | null) => (setGroupRaw(g), setMuscle(null), setEquip(null))
  const [q, setQ] = useState('')
  const [home, setHome] = useState(false)
  const search = q.trim().toLowerCase()
  const inGroup = group ? db.exercises.filter((e) => e.group === group) : []
  const muscles = [...new Set(inGroup.map((e) => e.muscle ?? e.group))].sort((a, b) => a.localeCompare(b, 'da'))
  const equipment = [...new Set(inGroup.map((e) => e.equipment).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'da'))
  const list = useMemo(
    () =>
      db.exercises
        .filter(
          (e) =>
            (!home || HOME_EQUIPMENT.has(e.equipment)) &&
            (search ? matches(e, search) : e.group === group && (!muscle || (e.muscle ?? e.group) === muscle) && (!equip || e.equipment === equip)),
        )
        .sort((a, b) => MUSCLE_GROUPS.indexOf(a.group) - MUSCLE_GROUPS.indexOf(b.group) || a.name.localeCompare(b.name, 'da')),
    [db.exercises, group, search, muscle, equip, home],
  )
  const count = (g: MuscleGroup) => db.exercises.filter((e) => e.group === g).length
  const usedIn = (g: MuscleGroup) => db.exercises.filter((e) => e.group === g && props.inDay.includes(e.id)).length
  return (
    <div className="stack">
      <div className="row-between">
        <h3>Øvelser</h3>
        {props.days.length > 1 && (
          <select id="lib-day" value={props.activeId} onChange={(e) => props.onDay(e.target.value)} style={{ width: 'auto', minHeight: 38, padding: '6px 12px' }} aria-label="Tilføj til dag">
            {props.days.map((d) => (
              <option key={d.id} value={d.id}>
                Til {d.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="search">
        <Icon name="search" size={18} />
        <input id="lib-q" placeholder="Søg øvelse eller udstyr" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <button type="button" className="toggle sm" aria-pressed={home} onClick={() => setHome(!home)} style={{ alignSelf: 'flex-start' }}>
        <Icon name="home" size={14} />
        Kan laves hjemme
      </button>
      {!search && !group && (
        <div className="group-grid">
          {MUSCLE_GROUPS.map((g) => (
            <button key={g} className="group-tile" style={bg(groupPhoto(g))} onClick={() => setGroup(g)}>
              <b>{g}</b>
              <span className="small">
                {count(g)} øvelser{usedIn(g) ? `, ${usedIn(g)} valgt` : ''}
              </span>
            </button>
          ))}
        </div>
      )}
      {(search || group) && (
        <>
          {!search && group && (
            <button className="btn quiet sm" style={{ alignSelf: 'flex-start', marginLeft: -8 }} onClick={() => setGroup(null)}>
              <Icon name="chevron-left" size={16} />
              Alle muskelgrupper
            </button>
          )}
          {!search && group && <h4>{group}</h4>}
          {!search && equipment.length > 1 && (
            <div className="filter-row">
              <span className="label">Udstyr</span>
              <div className="chips-scroll">
                <button className="toggle sm" aria-pressed={!equip} onClick={() => setEquip(null)}>Alle</button>
                {equipment.map((m) => (
                  <button key={m} className="toggle sm" aria-pressed={equip === m} onClick={() => setEquip(equip === m ? null : m)}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!search && muscles.length > 1 && (
            <div className="filter-row">
              <span className="label">Muskel</span>
              <div className="chips-scroll">
                <button className="toggle sm" aria-pressed={!muscle} onClick={() => setMuscle(null)}>Alle</button>
                {muscles.map((m) => (
                  <button key={m} className="toggle sm" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!search && <p className="small muted">{list.length} øvelser</p>}
          <ul className="pick-list">
            {list.map((e) => {
              const n = props.inDay.filter((x) => x === e.id).length
              return (
                <li key={e.id}>
                  <ExerciseArt ex={e} size={52} />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <b className="small" style={{ display: 'block' }}>{e.name}</b>
                    <span className="small muted">{e.muscle ?? e.group}, {e.equipment}</span>
                  </span>
                  {n > 0 && <span className="pill accent"><Icon name="check" size={12} />I {props.dayName.split('·')[0]!.trim()}</span>}
                  <button className="icon-btn accent sm" onClick={() => props.onPick(e)} aria-label={`Tilføj ${e.name}`}>
                    <Icon name="plus" size={18} />
                  </button>
                </li>
              )
            })}
            {list.length === 0 && <li className="muted small">Ingen øvelser. Opret dem under Øvelser.</li>}
          </ul>
        </>
      )}
    </div>
  )
}

/** Upload af egen video til en øvelse */
function VideoUpload({ exerciseId, url, onChange }: { exerciseId: string; url?: string; onChange: (url: string | undefined) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <Field label="Din video" hint={`valgfri, højst ${MAX_VIDEO_MB} MB`}>
      {url ? (
        <div className="stack" style={{ gap: 8 }}>
          <video className="ex-video" src={url} controls playsInline preload="metadata" />
          <div>
            <button
              type="button"
              className="btn quiet sm"
              onClick={() => {
                void removeExerciseVideo(url)
                onChange(undefined)
              }}
            >
              <Icon name="trash" size={16} />
              Fjern video
            </button>
          </div>
        </div>
      ) : (
        <label className={`upload-box${busy ? ' busy' : ''}`}>
          <input
            id="exm-video"
            type="file"
            accept="video/*"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              setBusy(true)
              setErr('')
              const r = await uploadExerciseVideo(exerciseId, file)
              setBusy(false)
              if (r.ok) onChange(r.url)
              else setErr(r.error)
            }}
          />
          {busy ? <Spinner className="up-spin" /> : <Icon name="video" size={20} />}
          <span>{busy ? 'Uploader video. Luk ikke vinduet' : 'Upload video fra telefon eller computer'}</span>
        </label>
      )}
      {err && <p className="error">{err}</p>}
    </Field>
  )
}

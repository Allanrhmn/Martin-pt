// Træningslogik: progression, skivekalkulator, rekorder og streak.
// Progressionsreglerne følger dobbelt progression: når alle sæt rammer
// toppen af rep-intervallet, lægges der vægt på. Store underkropsløft
// får 5 kg, alt andet 2,5 kg.
import type { Exercise, LoggedSet, ProgramDay, ProgramItem, WorkoutLog } from '../data/types'
import { startOfDay } from './util'

const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => Number(x.replace(',', '.')))

export const isTimed = (item: Pick<ProgramItem, 'reps'>) => /sek|sec|min/i.test(item.reps)

/** Tid i sekunder: "2 min" → 120, "1:30" → 90, "1 min 30 sek." → 90, "45 sek." → 45 */
export function durationSec(s: string): number | null {
  const t = s.toLowerCase().replace(',', '.')
  const mmss = t.match(/(\d+):(\d{1,2})/)
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2])
  const m = t.match(/(\d+(?:\.\d+)?)\s*min/)
  const sec = t.match(/(\d+)\s*(?:sek|sec|s\b)/)
  if (!m && !sec) return null
  return Math.round((m ? Number(m[1]) * 60 : 0) + (sec ? Number(sec[1]) : 0))
}

/** "45 sek.", "2 min.", "1 min. 30 sek." */
export const fmtDuration = (sec: number) => {
  if (sec < 60) return `${sec} sek.`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s ? `${m} min. ${s} sek.` : `${m} min.`
}

export function repsRange(reps: string): [number, number] {
  // Tid i minutter regnes om til sekunder, fx "2 min" → 120
  if (/min|:/i.test(reps)) {
    const parts = reps.split(/[–-]/).map((p) => durationSec(/min|sek|sec|:/i.test(p) ? p : p + (/min/i.test(reps) ? ' min' : ' sek')))
    const lo = parts[0] ?? null
    const hi = parts[1] ?? lo
    if (lo != null && hi != null) return [lo, hi]
  }
  const n = nums(reps)
  if (n.length === 0) return [0, 0]
  return [n[0]!, n[1] ?? n[0]!]
}

/** "2 × 12 kg" → 12, "60 kg" → 60, "Kropsvægt" → null */
export function parseLoad(load: string): number | null {
  const after = load.split('×')[1]
  const n = nums(after ?? load)
  return n.length ? n[0]! : null
}

export const isBarbell = (ex?: Exercise) => !!ex && /vægtstang/i.test(ex.equipment)

const BIG = new Set(['ex-squat', 'ex-front-squat', 'ex-leg-press', 'ex-hack-squat', 'ex-deadlift', 'ex-romanian-deadlift', 'ex-hip-thrust', 'ex-sumo-deadlift', 'ex-trap-bar-deadlift'])

/** Håndvægte og kettlebells går op med 2 kg (4 kg for kettlebells), stangøvelser med 2,5 eller 5 kg */
export function progressionStep(ex: Exercise | undefined, item: Pick<ProgramItem, 'load'>) {
  if (ex && /kettlebell/i.test(ex.equipment)) return 4
  if (item.load.includes('×') || (ex && /håndvægt/i.test(ex.equipment) && !/vægtstang/i.test(ex.equipment))) return 2
  return ex && BIG.has(ex.id) ? 5 : 2.5
}

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export const BAR_KG = 20

/** Skiver på hver side af en 20 kg stang, tungeste først. */
export function platesPerSide(total: number): number[] {
  let rest = (total - BAR_KG) / 2
  const out: number[] = []
  if (rest <= 0) return out
  for (const p of PLATES) {
    while (rest >= p - 0.001) {
      out.push(p)
      rest -= p
    }
  }
  return out
}

/** Farvekode på konkurrenceskiver (IWF): rød 25, blå 20, gul 15, grøn 10, hvid 5 */
export const plateColor: Record<number, string> = {
  25: 'var(--plate-red)',
  20: 'var(--plate-blue)',
  15: 'var(--plate-yellow)',
  10: 'var(--plate-green)',
  5: 'var(--plate-white)',
  2.5: 'var(--plate-small)',
  1.25: 'var(--plate-small)',
}

export function estimatedMinutes(day: ProgramDay) {
  let sec = 8 * 60 // generel opvarmning
  for (const it of day.items) {
    const setSec = isTimed(it) ? repsRange(it.reps)[1] : 45
    sec += it.sets * setSec + Math.max(0, it.sets - 1) * it.restSec + 60
  }
  return Math.round(sec / 60)
}

/** Estimeret 1RM (Epley). Kun meningsfuld op til ca. 12 gentagelser. */
export const e1rm = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30))

export function setsFor(log: WorkoutLog, itemId: string) {
  return log.sets.filter((s) => s.itemId === itemId && s.done)
}

/** Seneste afsluttede log, hvor kunden har lavet denne øvelse */
export function lastSetsForExercise(logs: WorkoutLog[], clientId: string, exerciseId: string, excludeLogId?: string) {
  const done = logs
    .filter((l) => l.clientId === clientId && l.finishedAt && l.id !== excludeLogId)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  for (const l of done) {
    const s = l.sets.filter((x) => x.exerciseId === exerciseId && x.done)
    if (s.length) return s
  }
  return []
}

/** Forslag til næste gang ud fra sidst loggede sæt */
export function suggestion(item: ProgramItem, ex: Exercise | undefined, last: LoggedSet[]) {
  const [, top] = repsRange(item.reps)
  if (!last.length || !top) return null
  const w = last[0]!.weight
  const allTop = last.length >= item.sets && last.every((s) => (s.reps ?? 0) >= top)
  if (isTimed(item)) return allTop ? { weight: w, reps: top + 5, text: `Hold ${top + 5} sek. næste gang` } : null
  if (w == null) return allTop ? { weight: w, reps: top + 1, text: `Prøv ${top + 1} gentagelser næste gang` } : null
  if (allTop) {
    const nw = w + progressionStep(ex, item)
    return { weight: nw, reps: null, text: `Alle sæt nåede ${top}. Læg på: ${fmtKg(nw)}` }
  }
  return { weight: w, reps: null, text: `Bliv på ${fmtKg(w)}, og gå efter én gentagelse mere` }
}

export const fmtKg = (w: number | null) => (w == null ? 'kropsvægt' : `${String(w).replace('.', ',')} kg`)

export interface Best {
  weight: number
  reps: number
}

/** Bedste sæt pr. øvelse: tungeste vægt, eller flest gentagelser på samme vægt */
export function bests(logs: WorkoutLog[], clientId: string, excludeLogId?: string) {
  const map = new Map<string, Best>()
  for (const l of logs) {
    if (l.clientId !== clientId || !l.finishedAt || l.id === excludeLogId) continue
    for (const s of l.sets) {
      if (!s.done || s.weight == null || s.reps == null) continue
      const b = map.get(s.exerciseId)
      if (!b || s.weight > b.weight || (s.weight === b.weight && s.reps > b.reps))
        map.set(s.exerciseId, { weight: s.weight, reps: s.reps })
    }
  }
  return map
}

export function isPR(s: LoggedSet, prev?: Best) {
  if (!s.done || s.weight == null || s.reps == null) return false
  if (!prev) return false // første gang tæller ikke som rekord
  return s.weight > prev.weight || (s.weight === prev.weight && s.reps > prev.reps)
}

/** Antal uger i træk (inkl. denne eller sidste uge) med mindst ét gennemført pas */
export function weekStreak(logs: WorkoutLog[], clientId: string) {
  const weeks = new Set<number>()
  const weekKey = (d: Date) => {
    const x = startOfDay(d)
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
    return x.getTime()
  }
  for (const l of logs) if (l.clientId === clientId && l.finishedAt) weeks.add(weekKey(new Date(l.startedAt)))
  let k = weekKey(new Date())
  if (!weeks.has(k)) k -= 7 * 86400000
  let n = 0
  while (weeks.has(k)) {
    n++
    k -= 7 * 86400000
  }
  return n
}

export type Trend = 'op' | 'stille' | 'ned' | 'få'

/** Udvikling pr. øvelse ud fra bedste estimerede 1RM i de seneste pas */
export function exerciseTrend(logs: WorkoutLog[], clientId: string, exerciseId: string): { trend: Trend; points: number[] } {
  const sessions = logs
    .filter((l) => l.clientId === clientId && l.finishedAt)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((l) => {
      const s = l.sets.filter((x) => x.exerciseId === exerciseId && x.done && x.weight != null && x.reps != null)
      return s.length ? Math.max(...s.map((x) => e1rm(x.weight!, Math.min(x.reps!, 12)))) : null
    })
    .filter((x): x is number => x != null)
  const points = sessions.slice(-6)
  if (points.length < 3) return { trend: 'få', points }
  const first = points[0]!
  const last = points[points.length - 1]!
  const change = (last - first) / first
  return { trend: change > 0.02 ? 'op' : change < -0.02 ? 'ned' : 'stille', points }
}

export const trendLabel: Record<Trend, string> = {
  op: 'Bliver stærkere',
  stille: 'Står stille',
  ned: 'Går tilbage',
  få: 'For få pas',
}

/** Antal gennemførte sæt pr. muskelgruppe de seneste 7 dage */
export function weeklySetsByGroup(logs: WorkoutLog[], clientId: string, groupOf: (exerciseId: string) => string | undefined) {
  const since = Date.now() - 7 * 86400000
  const map = new Map<string, number>()
  for (const l of logs) {
    if (l.clientId !== clientId || !l.finishedAt || new Date(l.startedAt).getTime() < since) continue
    for (const s of l.sets) {
      if (!s.done) continue
      const g = groupOf(s.exerciseId)
      if (g) map.set(g, (map.get(g) ?? 0) + 1)
    }
  }
  return map
}

const weekStartOf = (d: Date) => {
  const x = startOfDay(d)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

/** Løftet vægt (kg × reps), sæt og minutter pr. uge, de seneste `weeks` uger */
export function weeklyVolume(logs: WorkoutLog[], clientId: string, weeks = 8) {
  const now = weekStartOf(new Date())
  const out = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(now)
    start.setDate(start.getDate() - (weeks - 1 - i) * 7)
    return { start, kg: 0, sets: 0, minutes: 0, sessions: 0 }
  })
  for (const l of logs) {
    if (l.clientId !== clientId || !l.finishedAt) continue
    const ws = weekStartOf(new Date(l.startedAt)).getTime()
    const w = out.find((o) => o.start.getTime() === ws)
    if (!w) continue
    w.sessions++
    w.minutes += Math.round((new Date(l.finishedAt).getTime() - new Date(l.startedAt).getTime()) / 60000)
    for (const s of l.sets) {
      if (!s.done) continue
      w.sets++
      if (s.weight != null && s.reps != null) w.kg += s.weight * s.reps
    }
  }
  return out
}

export interface PersonalRecord {
  exerciseId: string
  weight: number
  reps: number
  e1rm: number
  date: string
}

/** Bedste sæt pr. øvelse (højeste estimerede 1RM) */
export function personalRecords(logs: WorkoutLog[], clientId: string): PersonalRecord[] {
  const map = new Map<string, PersonalRecord>()
  for (const l of logs) {
    if (l.clientId !== clientId || !l.finishedAt) continue
    for (const s of l.sets) {
      if (!s.done || s.weight == null || s.reps == null || s.weight <= 0) continue
      const est = e1rm(s.weight, Math.min(s.reps, 12))
      const cur = map.get(s.exerciseId)
      if (!cur || est > cur.e1rm) map.set(s.exerciseId, { exerciseId: s.exerciseId, weight: s.weight, reps: s.reps, e1rm: est, date: l.startedAt })
    }
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date))
}

/** Udstyr man typisk har derhjemme */
export const HOME_EQUIPMENT = new Set(['Kropsvægt', 'Elastik', 'Håndvægte', 'Kettlebell', 'Væg', 'Håndklæde', 'Stol', 'Dørkarm', 'Kasse', 'Pilatesbold', 'Pull-up-stang'])

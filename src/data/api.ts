// Alle handlinger, appen kan udføre på data. Navnene svarer til det,
// der senere bliver Supabase-kald (insert/update/delete på de samme tabeller).
import { VIEW_BLOCKED, flush, getDb, isViewing, refreshBusy, refreshSubscriptions, removeClientLocal, update } from './store'
import { supabase } from '../lib/supabase'
import type {
  AvailabilityWindow,
  Booking,
  BookingKind,
  Db,
  Exercise,
  Goal,
  Intake,
  NutritionPlan,
  Profile,
  Program,
  Role,
  Settings,
  TrainerProfile,
  Readiness,
  Pricing,
  Subscription,
  MeetingPricing,
  Message,
} from './types'
import { atTime, isoWeekday, minutesOf, nowIso, startOfDay, uid } from '../lib/util'
import { parseLoad, repsRange, isTimed, lastSetsForExercise, suggestion } from '../lib/training'
import { site } from '../config'
import { DEFAULT_MEETINGS } from './defaults'
import { forgetDevice, notifyPush } from '../lib/push'

// ---------- Login ----------

type Result = { ok: true } | { ok: false; error: string }

const authError = (msg: string) => {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'E-mail eller adgangskode passer ikke. Tjek stavningen og prøv igen.'
  if (m.includes('not confirmed')) return 'Du skal først bekræfte din e-mail. Tjek din indbakke, også spam.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Der findes allerede en profil med den e-mail. Log ind i stedet.'
  if (m.includes('password') && m.includes('characters')) return 'Adgangskoden skal være på mindst 8 tegn.'
  if (m.includes('rate limit') || m.includes('too many')) return 'For mange forsøg lige nu. Vent et par minutter, og prøv igen.'
  return 'Noget gik galt. Prøv igen om lidt.'
}

export async function login(email: string, password: string): Promise<Result> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  return error ? { ok: false, error: authError(error.message) } : { ok: true }
}

export async function logout() {
  await flush()
  await forgetDevice().catch(() => {})
  await supabase.auth.signOut()
}

export async function sendPasswordReset(email: string): Promise<Result> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
  return error ? { ok: false, error: authError(error.message) } : { ok: true }
}

export async function setNewPassword(password: string): Promise<Result> {
  const { error } = await supabase.auth.updateUser({ password })
  return error ? { ok: false, error: authError(error.message) } : { ok: true }
}

export async function hasTrainer() {
  const { data } = await supabase.rpc('has_trainer')
  return data !== false
}

/** Opretter trænerkontoen. Virker kun, så længe der ikke findes en træner. */
export async function createTrainer(name: string, email: string, password: string): Promise<Result & { confirm?: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim(), claim_trainer: true }, emailRedirectTo: window.location.origin },
  })
  if (error) return { ok: false, error: authError(error.message) }
  return { ok: true, confirm: !data.session }
}

export async function deleteMyAccount(): Promise<Result> {
  if (isViewing()) return { ok: false, error: VIEW_BLOCKED }
  const db = getDb()
  const mine = db.subscriptions.find((s) => s.clientId === db.profiles.find((p) => p.role === 'client')?.id)
  if (mine && isRecurring(mine)) {
    const r = await billing<{ ok: boolean }>({ action: 'cancel' })
    if (!r.ok) return { ok: false, error: 'Dit abonnement kunne ikke stoppes. Skriv til din træner.' }
  }
  const { error } = await supabase.rpc('delete_my_account')
  if (error) return { ok: false, error: 'Kontoen kunne ikke slettes. Skriv til din træner.' }
  await supabase.auth.signOut()
  return { ok: true }
}

/** Træneren sletter en kunde. Konto og alle kundens data forsvinder. */
export async function deleteClient(id: string): Promise<Result> {
  await flush()
  const sub = getDb().subscriptions.find((s) => s.clientId === id)
  if (sub && isRecurring(sub)) {
    const r = await billing<{ ok: boolean }>({ action: 'cancel', clientId: id })
    if (!r.ok) return { ok: false, error: 'Kundens abonnement kunne ikke stoppes. Prøv igen.' }
  }
  const { error } = await supabase.rpc('delete_client', { target: id })
  if (error) return { ok: false, error: 'Kunden kunne ikke slettes. Prøv igen.' }
  removeClientLocal(id)
  void refreshBusy()
  return { ok: true }
}

export interface SignupInput {
  name: string
  email: string
  phone: string
  password: string
  intake: Omit<Intake, 'clientId' | 'createdAt'>
  bookingStart: string | null
  bookingNote?: string
}

/** Tilmelding. Profil, svar, opstartsmøde og velkomstbesked oprettes i databasen (se handle_new_user). */
export async function signup(input: SignupInput): Promise<Result & { confirm?: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        name: input.name.trim(),
        phone: input.phone.trim(),
        intake: input.intake,
        booking: input.bookingStart ? { start: input.bookingStart, note: (input.bookingNote ?? '').trim(), minutes: getDb().settings.slotMinutes } : null,
      },
    },
  })
  if (error) return { ok: false, error: authError(error.message) }
  // Supabase svarer uden fejl, hvis e-mailen allerede findes, men uden identiteter
  if (data.user && data.user.identities?.length === 0) return { ok: false, error: authError('already registered') }
  return { ok: true, confirm: !data.session }
}

// ---------- Kunder ----------

export function updateProfile(id: string, patch: Partial<Pick<Profile, 'name' | 'email' | 'phone'>>) {
  update((d) => {
    const p = d.profiles.find((x) => x.id === id)
    if (p) Object.assign(p, patch)
  })
}

// ---------- Noter ----------

export function addNote(clientId: string, text: string, shared: boolean) {
  update((d) => {
    d.notes.push({ id: uid('n'), clientId, text: text.trim(), shared, createdAt: nowIso() })
  })
}
export function toggleNoteShared(id: string) {
  update((d) => {
    const n = d.notes.find((x) => x.id === id)
    if (n) n.shared = !n.shared
  })
}
export function deleteNote(id: string) {
  update((d) => {
    d.notes = d.notes.filter((x) => x.id !== id)
  })
}

// ---------- Mål ----------

export function saveGoal(goal: Omit<Goal, 'id' | 'createdAt'> & { id?: string }) {
  update((d) => {
    const ex = goal.id && d.goals.find((g) => g.id === goal.id)
    if (ex) Object.assign(ex, goal)
    else d.goals.push({ ...goal, id: uid('g'), createdAt: nowIso() })
  })
}
export function toggleGoal(id: string) {
  update((d) => {
    const g = d.goals.find((x) => x.id === id)
    if (g) g.done = !g.done
  })
}
export function deleteGoal(id: string) {
  update((d) => {
    d.goals = d.goals.filter((x) => x.id !== id && x.parentId !== id)
  })
}

// ---------- Øvelser ----------

export function saveExercise(ex: Omit<Exercise, 'id'> & { id?: string }) {
  return update((d) => {
    const found = ex.id && d.exercises.find((e) => e.id === ex.id)
    if (found) {
      Object.assign(found, ex)
      return found.id
    }
    const id = uid('ex')
    d.exercises.push({ ...ex, id })
    return id
  })
}
export function exerciseInUse(db: Db, id: string) {
  return db.programs.filter((p) => p.days.some((day) => day.items.some((i) => i.exerciseId === id)))
}
export function deleteExercise(id: string) {
  update((d) => {
    d.exercises = d.exercises.filter((e) => e.id !== id)
  })
}

// ---------- Programmer ----------

export function emptyProgram(clientId: string | null): Program {
  const now = nowIso()
  return {
    id: uid('pr'),
    name: '',
    description: '',
    isTemplate: clientId == null,
    clientId,
    fromTemplateId: null,
    weeks: 6,
    progression: 'Når alle sæt når toppen af rep-intervallet, så læg 2,5 kg på (5 kg på squat, dødløft og benpres).',
    days: [{ id: uid('pd'), name: 'Dag A', items: [] }],
    // Et nyt kundeprogram starter som kladde, så kunden ikke ser det halvfærdigt
    active: false,
    draft: clientId != null,
    createdAt: now,
    updatedAt: now,
  }
}

const programContent = (p: Program) => ({ name: p.name, description: p.description, weeks: p.weeks, progression: p.progression, days: p.days })
export const sameProgram = (a: Program, b: Program) => JSON.stringify(programContent(a)) === JSON.stringify(programContent(b))
/** Kan kunden se programmet lige nu? */
export const clientSees = (p: Program) => p.clientId != null && !p.draft
/** Ændringer til programmet, som kunden ikke kan se endnu */
export const pendingEdit = (db: Db, programId: string) => db.programs.find((p) => p.editOf === programId) ?? null
/** Programmet, som træneren arbejder på det: med de ændringer, der ikke er udgivet */
export function workingCopy(db: Db, p: Program): Program {
  const edit = pendingEdit(db, p.id)
  return structuredClone(edit ? { ...p, ...programContent(edit) } : p)
}

function applyEdit(d: Db, p: Program) {
  const edit = pendingEdit(d, p.id)
  if (!edit) return
  Object.assign(p, programContent(edit), { updatedAt: nowIso() })
  d.programs = d.programs.filter((x) => x !== edit)
}

/**
 * Gem løbende, mens træneren retter. Kladder og skabeloner gemmes direkte. Kan kunden se programmet,
 * lægges ændringerne i en kladde ved siden af, så kunden beholder den udgivne version.
 */
export function autosaveProgram(work: Program) {
  update((d) => {
    const p = d.programs.find((x) => x.id === work.id)
    if (!p) return
    const content = structuredClone({ ...programContent(work), name: work.name.trim() || 'Uden navn' })
    if (!clientSees(p)) {
      Object.assign(p, content, { updatedAt: nowIso() })
      return
    }
    const old = pendingEdit(d, p.id)
    const next: Program = { ...p, ...content, id: `${p.id}-ret`, editOf: p.id, fromTemplateId: null, active: false, draft: true, createdAt: old?.createdAt ?? nowIso(), updatedAt: nowIso() }
    d.programs = d.programs.filter((x) => x.editOf !== p.id)
    if (!sameProgram(p, next)) d.programs.push(next)
  })
}

/** Vis ændringerne for kunden. Programmet beholder sit id, så kundens træningslog stadig passer. */
export function publishEdit(programId: string) {
  update((d) => {
    const p = d.programs.find((x) => x.id === programId)
    if (p) applyEdit(d, p)
  })
}

/** Giv kunden adgang til en kladde. Den bliver kundens aktive program. */
export function publishProgram(id: string) {
  update((d) => {
    const p = d.programs.find((x) => x.id === id)
    if (!p || !p.clientId) return
    d.programs.forEach((x) => {
      if (x.clientId === p.clientId) x.active = false
    })
    p.draft = false
    p.active = true
    p.updatedAt = nowIso()
  })
}

/** Skjul programmet for kunden igen */
export function unpublishProgram(id: string) {
  update((d) => {
    const p = d.programs.find((x) => x.id === id)
    if (!p) return
    // Nu er hele programmet en kladde, så ændringer behøver ikke ligge for sig
    applyEdit(d, p)
    p.draft = true
    p.active = false
    p.updatedAt = nowIso()
  })
}

export function saveProgram(p: Program) {
  update((d) => {
    const i = d.programs.findIndex((x) => x.id === p.id)
    const next = { ...p, updatedAt: nowIso() }
    if (next.active && next.clientId)
      d.programs.forEach((x) => {
        if (x.clientId === next.clientId && x.id !== next.id) x.active = false
      })
    if (i >= 0) d.programs[i] = next
    else d.programs.push(next)
  })
}

export function deleteProgram(id: string) {
  update((d) => {
    d.programs = d.programs.filter((p) => p.id !== id && p.editOf !== id)
  })
}

/** Kopiér en skabelon til en kunde. Kopien kan rettes uden at skabelonen ændres. */
export function assignTemplate(templateId: string, clientId: string) {
  return update((d) => {
    const t = d.programs.find((p) => p.id === templateId)
    if (!t) return null
    const now = nowIso()
    const copy: Program = {
      ...structuredClone(t),
      id: uid('pr'),
      isTemplate: false,
      clientId,
      fromTemplateId: t.id,
      active: false,
      draft: true,
      createdAt: now,
      updatedAt: now,
    }
    copy.days = copy.days.map((day) => ({ ...day, id: uid('pd'), items: day.items.map((it) => ({ ...it, id: uid('pi') })) }))
    d.programs.push(copy)
    return copy.id
  })
}

export function saveAsTemplate(programId: string) {
  update((d) => {
    const p = d.programs.find((x) => x.id === programId)
    if (!p) return
    const now = nowIso()
    d.programs.push({ ...structuredClone(p), id: uid('pr'), isTemplate: true, clientId: null, fromTemplateId: null, active: false, draft: false, name: p.name + ' (skabelon)', createdAt: now, updatedAt: now })
  })
}

// ---------- Kost ----------

export function emptyNutrition(clientId: string): NutritionPlan {
  const meal = (name: string, time: string) => ({ id: uid('m'), name, time, text: '', items: [] })
  return {
    clientId,
    calories: null,
    protein: null,
    carbs: null,
    fat: null,
    guidance: '',
    meals: [meal('Morgenmad', '07.00'), meal('Frokost', '12.00'), meal('Mellemmåltid', '15.00'), meal('Aftensmad', '18.30')],
    draft: true,
    updatedAt: nowIso(),
  }
}
export function saveNutrition(plan: NutritionPlan) {
  update((d) => {
    const next = { ...plan, updatedAt: nowIso() }
    const i = d.nutrition.findIndex((n) => n.clientId === plan.clientId)
    if (i >= 0) d.nutrition[i] = next
    else d.nutrition.push(next)
  })
}

// ---------- Kalender ----------

export function saveAvailability(windows: AvailabilityWindow[], settings: Settings) {
  update((d) => {
    d.availability = windows
    d.settings = { ...settings, lengthChosen: true }
  })
}

/** Ledige tider ud fra trænerens faste tider, minus bookinger og for sene tider. */
export function freeSlots(db: Db, from: Date, days: number): Date[] {
  const out: Date[] = []
  const earliest = Date.now() + db.settings.minNoticeHours * 3600000
  const booked = [...db.bookings.filter((b) => b.status === 'booket'), ...db.busy]
  for (let i = 0; i < days; i++) {
    // setDate og ikke 24 timer ad gangen, ellers bliver dagen forkert, når uret stilles
    const day = startOfDay(from)
    day.setDate(day.getDate() + i)
    for (const w of db.availability.filter((a) => a.weekday === isoWeekday(day))) {
      for (let m = minutesOf(w.start); m + db.settings.slotMinutes <= minutesOf(w.end); m += db.settings.slotMinutes) {
        const start = atTime(day, `${Math.floor(m / 60)}:${m % 60}`)
        if (start.getTime() < earliest) continue
        const end = start.getTime() + db.settings.slotMinutes * 60000
        const clash = booked.some((b) => {
          const bs = new Date(b.start).getTime()
          return bs < end && bs + b.minutes * 60000 > start.getTime()
        })
        if (!clash) out.push(start)
      }
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime())
}

// ---------- Pris på ekstra møder ----------

export const meetingPricing = (db: Db): MeetingPricing => db.pricing.meetings ?? DEFAULT_MEETINGS

/** Prisen for et møde ud fra timeprisen, fx 300 kr. i timen = 150 kr. for 30 minutter */
export const priceFor = (hourRate: number, minutes: number) => Math.round((hourRate * minutes) / 60)

/** Kundens møder i samme kalendermåned, i den rækkefølge de blev booket. Opstartsmødet tæller ikke med. */
function monthMeetings(db: Db, clientId: string, when: Date) {
  return db.bookings
    .filter((b) => {
      const s = new Date(b.start)
      return b.clientId === clientId && b.status === 'booket' && b.kind !== 'Opstartsmøde' && s.getFullYear() === when.getFullYear() && s.getMonth() === when.getMonth()
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

/** Hvad et nyt møde kommer til at koste kunden. 0 = med i forløbet */
export function quoteMeeting(db: Db, clientId: string, start: Date, kind: BookingKind) {
  const m = meetingPricing(db)
  if (kind === 'Opstartsmøde' || !m.hourRate || monthMeetings(db, clientId, start).length < m.includedPerMonth) return 0
  return priceFor(m.hourRate, db.settings.slotMinutes)
}

/** Prisen på et booket møde. Bliver et tidligere møde i måneden aflyst, rykker det næste ind på dets plads og bliver gratis. */
export function extraPrice(db: Db, b: Booking) {
  if (!b.price || b.status !== 'booket') return 0
  const nth = monthMeetings(db, b.clientId, new Date(b.start)).findIndex((x) => x.id === b.id)
  return nth >= (b.included ?? 0) ? b.price : 0
}

/** Møder, der ligger oven i et tidsrum. Bruges, når træneren selv vælger tidspunktet. */
export function clashes(db: Db, start: Date, minutes: number): Booking[] {
  const from = start.getTime()
  return db.bookings.filter((b) => {
    const s = new Date(b.start).getTime()
    return b.status === 'booket' && s < from + minutes * 60000 && s + b.minutes * 60000 > from
  })
}

/** price sættes kun, når kunden selv booker og har set prisen. minutes sættes kun, når træneren selv lægger mødet ind. */
export function book(clientId: string, start: Date, kind: BookingKind, note = '', price = 0, minutes = getDb().settings.slotMinutes) {
  window.setTimeout(() => void flush().then(refreshBusy), 0)
  const id = uid('b')
  notifyPush('bookings', id)
  update((d) => {
    d.bookings.push({ id, clientId, start: start.toISOString(), minutes, kind, status: 'booket', note: note.trim(), createdAt: nowIso(), ...(price ? { price, included: meetingPricing(d).includedPerMonth } : {}) })
  })
}

export function cancelBooking(id: string) {
  update((d) => {
    const b = d.bookings.find((x) => x.id === id)
    if (b) b.status = 'aflyst'
  })
  notifyPush('bookings', id)
}

export function upcoming(db: Db, clientId?: string): Booking[] {
  const now = Date.now() - 3600000
  return db.bookings
    .filter((b) => b.status === 'booket' && new Date(b.start).getTime() > now && (!clientId || b.clientId === clientId))
    .sort((a, b) => a.start.localeCompare(b.start))
}

// ---------- Beskeder ----------

export function sendMessage(clientId: string, from: Role, text: string, extra: { replyTo?: string | null; image?: string | null } = {}) {
  const id = uid('msg')
  notifyPush('messages', id)
  update((d) => {
    d.messages.push({
      id,
      clientId,
      from,
      text: text.trim(),
      createdAt: nowIso(),
      readByTrainer: from === 'trainer',
      readByClient: from === 'client',
      ...(extra.replyTo ? { replyTo: extra.replyTo } : {}),
      ...(extra.image ? { image: extra.image } : {}),
    })
  })
}

/** Sæt eller fjern sin emoji på en besked. Samme emoji igen fjerner den. */
export function reactToMessage(id: string, who: Role, emoji: string) {
  update((d) => {
    const m = d.messages.find((x) => x.id === id)
    if (!m) return
    const r = { ...(m.reactions ?? {}) }
    if (r[who] === emoji) delete r[who]
    else r[who] = emoji
    m.reactions = r
  })
}

/** Gør et billede mindre (maks 1280 px, JPEG), så det kan sendes i en besked */
export function shrinkImage(file: File, max = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = () => (URL.revokeObjectURL(url), reject(new Error('Billedet kunne ikke læses')))
    img.src = url
  })
}

export function markRead(clientId: string, reader: Role) {
  const db = getDb()
  const unread = db.messages.some((m) => m.clientId === clientId && (reader === 'trainer' ? !m.readByTrainer : !m.readByClient))
  if (!unread) return
  update((d) => {
    d.messages.forEach((m) => {
      if (m.clientId !== clientId) return
      if (reader === 'trainer') m.readByTrainer = true
      else m.readByClient = true
    })
  })
}

// ---------- Træningslog ----------

/** Start et pas, eller fortsæt et påbegyndt pas på samme dag. */
export function startWorkout(clientId: string, programId: string, dayId: string) {
  const db = getDb()
  const draft = db.logs.find((l) => l.clientId === clientId && !l.finishedAt && l.programId === programId && l.dayId === dayId)
  if (draft) return draft.id
  return update((d) => {
    const program = d.programs.find((p) => p.id === programId)!
    const day = program.days.find((x) => x.id === dayId)!
    // Fjern andre påbegyndte pas, så der kun er ét ad gangen
    d.logs = d.logs.filter((l) => !(l.clientId === clientId && !l.finishedAt))
    const id = uid('log')
    d.logs.push({
      id,
      clientId,
      programId,
      dayId,
      dayName: day.name,
      startedAt: nowIso(),
      finishedAt: null,
      comment: '',
      sets: day.items.flatMap((it) => {
        const ex = d.exercises.find((e) => e.id === it.exerciseId)
        const sug = suggestion(it, ex, lastSetsForExercise(d.logs, clientId, it.exerciseId))
        const weight = sug?.weight ?? parseLoad(it.load)
        const reps = sug?.reps ?? (isTimed(it) ? repsRange(it.reps)[0] : repsRange(it.reps)[1])
        return Array.from({ length: it.sets }, (_, k) => ({ itemId: it.id, exerciseId: it.exerciseId, setNo: k + 1, weight, reps, done: false }))
      }),
    })
    return id
  })
}

export function updateSet(logId: string, itemId: string, setNo: number, patch: { weight?: number | null; reps?: number | null; done?: boolean }) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    const s = l?.sets.find((x) => x.itemId === itemId && x.setNo === setNo)
    if (s) Object.assign(s, patch)
    // Ny vægt på et sæt følger med til de kommende sæt, der ikke er lavet endnu
    if (l && patch.weight !== undefined)
      l.sets.forEach((x) => {
        if (x.itemId === itemId && x.setNo > setNo && !x.done) x.weight = patch.weight!
      })
  })
}

/** Fjerner øvelsens sidste sæt, hvis det ikke er lavet endnu */
export function removeSet(logId: string, itemId: string) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    const last = l?.sets.filter((s) => s.itemId === itemId).pop()
    if (l && last && !last.done) l.sets = l.sets.filter((s) => s !== last)
  })
}

export function addSet(logId: string, itemId: string) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    if (!l) return
    const sets = l.sets.filter((s) => s.itemId === itemId)
    const last = sets[sets.length - 1]
    if (!last) return
    const idx = l.sets.indexOf(last)
    l.sets.splice(idx + 1, 0, { ...last, setNo: last.setNo + 1, done: false })
  })
}

export function finishWorkout(logId: string, comment: string) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    if (l) {
      l.finishedAt = nowIso()
      l.comment = comment.trim()
    }
  })
}

export function discardWorkout(logId: string) {
  update((d) => {
    d.logs = d.logs.filter((l) => l.id !== logId)
  })
}

// ---------- Opslag ----------

export const clients = (db: Db) => db.profiles.filter((p) => p.role === 'client').sort((a, b) => a.name.localeCompare(b.name, 'da'))
export const activeProgram = (db: Db, clientId: string) => db.programs.find((p) => p.clientId === clientId && p.active) ?? null
export const exerciseMap = (db: Db) => new Map(db.exercises.map((e) => [e.id, e]))
export const unreadForTrainer = (db: Db, clientId?: string) =>
  db.messages.filter((m) => !m.readByTrainer && (!clientId || m.clientId === clientId)).length
export const unreadForClient = (db: Db, clientId: string) => db.messages.filter((m) => m.clientId === clientId && !m.readByClient).length

const relDay = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  return d === 0 ? 'i dag' : d === 1 ? 'i går' : `for ${d} dage siden`
}

export interface Attention {
  clientId: string
  kind: 'besked' | 'program' | 'inaktiv' | 'skade' | 'feedback' | 'dagsform'
  logId?: string
  text: string
}

/** Faste regler for "Kræver opmærksomhed" */
export function attentionList(db: Db): Attention[] {
  const out: Attention[] = []
  const all = clients(db)
  const firstOf = (name: string) => name.split(' ')[0]!
  for (const c of all) {
    // Deler flere kunder fornavn, vises hele navnet, så man kan se forskel
    const first = all.some((x) => x.id !== c.id && firstOf(x.name).toLowerCase() === firstOf(c.name).toLowerCase()) ? c.name : firstOf(c.name)
    const unread = unreadForTrainer(db, c.id)
    if (unread) out.push({ clientId: c.id, kind: 'besked', text: `${first} venter på svar (${unread} ${unread === 1 ? 'besked' : 'beskeder'})` })
    const prog = activeProgram(db, c.id)
    const start = upcoming(db, c.id).find((b) => b.kind === 'Opstartsmøde')
    if (!prog)
      out.push({
        clientId: c.id,
        kind: 'program',
        text: start ? `${first} har opstartsmøde ${new Date(start.start).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' })} og mangler et program` : `${first} har intet program`,
      })
    const intake = db.intakes.find((i) => i.clientId === c.id)
    if (intake && intake.hasInjury && !prog)
      out.push({ clientId: c.id, kind: 'skade', text: `${first} har nævnt en skade (${intake.injuryAreas.join(', ').toLowerCase() || 'se svar'}). Læs det før mødet` })
    const needs = db.logs
      .filter((l) => l.clientId === c.id && l.finishedAt && !l.feedback && Date.now() - new Date(l.startedAt).getTime() < 7 * 86400000)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
    if (needs) out.push({ clientId: c.id, kind: 'feedback', logId: needs.id, text: `${first} har logget ${needs.dayName}. Giv feedback` })
    const recent = db.logs
      .filter((l) => l.clientId === c.id && l.readiness && Date.now() - new Date(l.startedAt).getTime() < 4 * 86400000)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
    if (recent && readinessScore(recent.readiness!) <= 2.5)
      out.push({ clientId: c.id, kind: 'dagsform', logId: recent.id, text: `${first} havde lav dagsform (${String(readinessScore(recent.readiness!)).replace('.', ',')} af 5) ${relDay(recent.startedAt)}` })
    if (prog) {
      const last = db.logs.filter((l) => l.clientId === c.id && l.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
      const days = last ? Math.floor((Date.now() - new Date(last.startedAt).getTime()) / 86400000) : null
      if (days == null || days >= 7) out.push({ clientId: c.id, kind: 'inaktiv', text: days == null ? `${first} har ikke logget et pas endnu` : `${first} har ikke logget et pas i ${days} dage` })
    }
  }
  const order = { besked: 0, skade: 1, dagsform: 2, program: 3, feedback: 4, inaktiv: 5 }
  return out.sort((a, b) => order[a.kind] - order[b.kind])
}

// ---------- Feedback ----------

export function giveFeedback(logId: string, text: string) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    if (l) l.feedback = text.trim() ? { text: text.trim(), createdAt: nowIso(), read: false } : undefined
  })
}

export function markFeedbackRead(clientId: string) {
  const db = getDb()
  if (!db.logs.some((l) => l.clientId === clientId && l.feedback && !l.feedback.read)) return
  update((d) => {
    d.logs.forEach((l) => {
      if (l.clientId === clientId && l.feedback) l.feedback.read = true
    })
  })
}

export const unreadFeedback = (db: Db, clientId: string) => db.logs.filter((l) => l.clientId === clientId && l.feedback && !l.feedback.read).length

// ---------- Trænerprofil og videokald ----------

export function saveTrainer(t: TrainerProfile) {
  update((d) => {
    d.trainer = t
    d.profiles.forEach((p) => {
      if (p.role === 'trainer') p.photo = t.photo || undefined
    })
  })
}

/** Kundens profilbillede. Kunden kan rette sit eget, og træneren kan rette alles. null fjerner det. */
export function saveProfilePhoto(id: string, photo: string | null) {
  update((d) => {
    const p = d.profiles.find((x) => x.id === id)
    if (p) p.photo = photo ?? undefined
  })
}

const CALL_OPEN_MS = 2 * 3600000

export const isCallMessage = (m: Message) => m.text.includes('har startet et videokald')

/** Trænerens seneste opkald til kunden, hvis det er startet inden for de sidste to timer. Kun træneren kan ringe op. */
export function openCall(db: Db, clientId: string): Message | null {
  const calls = db.messages.filter((m) => m.clientId === clientId && m.from === 'trainer' && isCallMessage(m) && Date.now() - Date.parse(m.createdAt) < CALL_OPEN_MS)
  return calls.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
}

/** Sender trænerens eksterne videolink i chatten og returnerer linket. Bruges kun, hvis videokald i appen ikke er sat op. */
export function startVideoCall(clientId: string) {
  const link = getDb().trainer.videoLink
  if (!link) return null
  sendMessage(clientId, 'trainer', `${site.trainerName} har startet et videokald. Deltag her: ${link}`)
  return link
}

/** Henter adgang til kundens private videorum i appen (Daily) */
export async function joinVideoRoom(clientId: string): Promise<{ ok: true; url: string } | { ok: false; error: string; notConfigured?: boolean }> {
  if (isViewing()) return { ok: false, error: VIEW_BLOCKED }
  const { data, error } = await supabase.functions.invoke('video-call', { body: { clientId } })
  if (error) {
    let j: any = null
    try {
      j = await (error as any).context?.json?.()
    } catch {}
    return { ok: false, error: j?.error ?? 'Videokaldet kunne ikke startes. Prøv igen.', notConfigured: j?.code === 'not_configured' }
  }
  const d = data as { url?: string; token?: string; error?: string }
  if (!d?.url || !d.token) return { ok: false, error: d?.error ?? 'Videokaldet kunne ikke startes. Prøv igen.' }
  return { ok: true, url: `${d.url}?t=${encodeURIComponent(d.token)}` }
}

/** Fortæller kunden i chatten, at træneren har startet et videokald i appen */
export function announceVideoCall(clientId: string) {
  sendMessage(clientId, 'trainer', `${site.trainerName} har startet et videokald. Tryk på Deltag i videokald her i chatten.`)
}

// ---------- Frit pas og dagsform ----------

export const FREE = 'free'

/** Start et pas uden program. Øvelserne tilføjes undervejs. */
export function startFreeWorkout(clientId: string) {
  const db = getDb()
  const draft = db.logs.find((l) => l.clientId === clientId && !l.finishedAt && l.programId === FREE)
  if (draft) return draft.id
  return update((d) => {
    d.logs = d.logs.filter((l) => !(l.clientId === clientId && !l.finishedAt))
    const id = uid('log')
    d.logs.push({ id, clientId, programId: FREE, dayId: FREE, dayName: 'Frit pas', startedAt: nowIso(), finishedAt: null, comment: '', sets: [] })
    return id
  })
}

export function addExerciseToLog(logId: string, exerciseId: string) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    if (!l) return
    const last = lastSetsForExercise(d.logs, l.clientId, exerciseId)
    const weight = last[0]?.weight ?? null
    const reps = last[0]?.reps ?? 10
    const itemId = uid('fi')
    for (let k = 1; k <= 3; k++) l.sets.push({ itemId, exerciseId, setNo: k, weight, reps, done: false })
  })
}

export function removeExerciseFromLog(logId: string, itemId: string) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    if (l) l.sets = l.sets.filter((s) => s.itemId !== itemId)
  })
}

export function setReadiness(logId: string, r: Readiness) {
  update((d) => {
    const l = d.logs.find((x) => x.id === logId)
    if (l) l.readiness = r
  })
}

/** Dagsform 1-5: gennemsnit af søvn og energi, og ømhed tæller omvendt */
export const readinessScore = (r: Readiness) => Math.round(((r.sleep + r.energy + (6 - r.soreness)) / 3) * 10) / 10

// ---------- Priser og betaling ----------

export function savePricing(pricing: Pricing) {
  update((d) => {
    d.pricing = pricing
  })
}

/** Kald serverfunktionen, der taler med Stripe */
export async function billing<T = { url: string }>(body: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (isViewing()) return { ok: false, error: VIEW_BLOCKED }
  const { data, error } = await supabase.functions.invoke('billing', { body })
  if (error) {
    let msg = 'Betalingen kunne ikke startes. Prøv igen.'
    try {
      const j = await (error as any).context?.json?.()
      if (j?.error) msg = j.error
    } catch {}
    return { ok: false, error: msg }
  }
  if ((data as any)?.error) return { ok: false, error: (data as any).error }
  return { ok: true, data: data as T }
}

export const isRecurring = (s: Subscription) => s.mode === 'subscription' && ['active', 'trialing', 'past_due', 'unpaid', 'incomplete'].includes(s.status)

/** Har kunden betalt for perioden lige nu? Tæller også betaling, træneren har registreret selv. */
export function isPaid(s: Subscription | undefined, manualUntil?: string): boolean {
  if (manualUntil && new Date(manualUntil).getTime() >= new Date().setHours(0, 0, 0, 0)) return true
  if (!s) return false
  if (s.status === 'active' || s.status === 'trialing') return true
  return s.status === 'paid' && !!s.currentPeriodEnd && new Date(s.currentPeriodEnd).getTime() > Date.now()
}

export function payState(s: Subscription | undefined, manualUntil?: string): { label: string; tone: 'ok' | 'warn' | 'danger' } {
  if (isPaid(s, manualUntil)) return { label: 'Betalt', tone: 'ok' }
  if (s && ['past_due', 'unpaid', 'incomplete'].includes(s.status)) return { label: 'Betaling fejlet', tone: 'danger' }
  return { label: 'Ikke betalt', tone: 'warn' }
}

export const kr = (n: number) => `${n.toLocaleString('da-DK')} kr.`

/** Teksten efter prisen: "/ md." eller fx "for 8 uger" ved engangsbetaling */
export const per = (p: { billing?: 'monthly' | 'once'; weeks?: number | null }) =>
  p.billing === 'once' ? (p.weeks ? `for ${p.weeks} uger` : 'engangsbeløb') : '/ md.'

export { refreshSubscriptions }

/** Betalingsstatus for en kunde, inkl. betaling registreret af træneren */
export function clientPay(db: Db, clientId: string) {
  const sub = db.subscriptions.find((s) => s.clientId === clientId)
  const intake = db.intakes.find((i) => i.clientId === clientId)
  return { sub, intake, paid: isPaid(sub, intake?.manualPaidUntil), state: payState(sub, intake?.manualPaidUntil) }
}

/** Træneren vælger kundens pakke og/eller registrerer betaling selv */
export function setClientBilling(clientId: string, patch: { packageId?: string; manualPaidUntil?: string }) {
  update((d) => {
    const i = d.intakes.find((x) => x.clientId === clientId)
    if (i) Object.assign(i, patch)
    else
      d.intakes.push({
        clientId,
        goals: [],
        goalText: '',
        obstacles: '',
        daysPerWeek: 2,
        sessionMinutes: 60,
        experience: 'Ny til styrketræning',
        trainingPlaces: [],
        hasInjury: false,
        injuryAreas: [],
        injuries: '',
        consentData: true,
        consentHealth: false,
        createdAt: nowIso(),
        ...patch,
      })
  })
}

// ---------- Øvelsesvideoer ----------

const VIDEO_BUCKET = 'exercise-videos'
export const MAX_VIDEO_MB = 50

/** Upload en video til en øvelse. Returnerer den offentlige adresse. */
export async function uploadExerciseVideo(exerciseId: string, file: File): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!file.type.startsWith('video/')) return { ok: false, error: 'Filen er ikke en video.' }
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) return { ok: false, error: `Videoen må højst fylde ${MAX_VIDEO_MB} MB. Optag et kortere klip eller i lavere kvalitet.` }
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4'
  const path = `${exerciseId.replace(/[^a-zA-Z0-9_-]/g, '')}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from(VIDEO_BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000', upsert: false })
  if (error) return { ok: false, error: 'Videoen kunne ikke uploades. Prøv igen.' }
  return { ok: true, url: supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl }
}

/** Slet en uploadet video (fejl ignoreres, øvelsen opdateres alligevel) */
export async function removeExerciseVideo(url: string) {
  const marker = `/${VIDEO_BUCKET}/`
  const i = url.indexOf(marker)
  if (i < 0) return
  await supabase.storage.from(VIDEO_BUCKET).remove([decodeURIComponent(url.slice(i + marker.length))])
}

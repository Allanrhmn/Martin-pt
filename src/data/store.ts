// Data-laget. Skærmene læser fra et lokalt spejl af databasen (db), så alt
// føles hurtigt. Hver ændring via update() sammenlignes med det forrige spejl,
// og de rækker, der er ændret, sendes til Supabase lidt efter.
// Ændringer fra andre (fx en ny besked) kommer ind via Realtime.
import { useSyncExternalStore } from 'react'
import type { Booking, Db, Message, Profile, Program, Subscription } from './types'
import { DEFAULT_AVAILABILITY, DEFAULT_PRICING, DEFAULT_SETTINGS, DEFAULT_TRAINER, libraryExercises, readSettings } from './defaults'
import { supabase } from '../lib/supabase'

type DocKey = 'intakes' | 'exercises' | 'programs' | 'nutrition' | 'goals' | 'notes' | 'bookings' | 'messages' | 'logs'
type AnyDoc = { id?: string; clientId?: string | null }

/** Samling i appen → tabel i Supabase. Kost og tilmelding har kundens id som nøgle. */
const DOCS: { key: DocKey; table: string; id: (x: any) => string }[] = [
  { key: 'intakes', table: 'intakes', id: (x) => x.clientId },
  { key: 'exercises', table: 'exercises', id: (x) => x.id },
  { key: 'programs', table: 'programs', id: (x) => x.id },
  { key: 'nutrition', table: 'nutrition', id: (x) => x.clientId },
  { key: 'goals', table: 'goals', id: (x) => x.id },
  { key: 'notes', table: 'notes', id: (x) => x.id },
  { key: 'bookings', table: 'bookings', id: (x) => x.id },
  { key: 'messages', table: 'messages', id: (x) => x.id },
  { key: 'logs', table: 'logs', id: (x) => x.id },
]
const CONFIG = ['trainer', 'settings', 'availability', 'pricing'] as const

function emptyDb(): Db {
  return {
    version: 1,
    profiles: [],
    intakes: [],
    exercises: libraryExercises(),
    programs: [],
    nutrition: [],
    goals: [],
    notes: [],
    availability: DEFAULT_AVAILABILITY,
    bookings: [],
    messages: [],
    logs: [],
    trainer: DEFAULT_TRAINER,
    settings: DEFAULT_SETTINGS,
    pricing: DEFAULT_PRICING,
    subscriptions: [],
    busy: [],
  }
}

let db: Db = emptyDb()
let userId: string | null = null
/** 'loading' indtil vi ved, om nogen er logget ind, og data er hentet */
let status: 'loading' | 'ready' = 'loading'
let recovery = false
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const getDb = () => viewing?.db ?? db
export const useDb = () => useSyncExternalStore(subscribe, getDb)
export const useStatus = () => useSyncExternalStore(subscribe, () => status)
export const usePasswordRecovery = () => useSyncExternalStore(subscribe, () => recovery)
export function endPasswordRecovery() {
  recovery = false
  emit()
}

/** Den, appen vises for: brugeren selv eller den kunde, træneren ser appen som */
export function useSession(): Profile | null {
  const id = useSyncExternalStore(subscribe, () => viewing?.id ?? userId)
  const d = useDb()
  return id ? d.profiles.find((p) => p.id === id) ?? null : null
}

// ---------- Se appen som en kunde ----------
// Træneren får en kopi med præcis de rækker, kunden selv kan hente. Man kan trykke på alt,
// men ændringerne rammer kun kopien og bliver aldrig sendt til Supabase.

let viewing: { id: string; db: Db } | null = null
const VIEW_KEY = 'energizeme-se-som'
export const VIEW_BLOCKED = 'Det kan du ikke, når du ser appen som kunde.'
export const isViewing = () => viewing !== null
/** Kundens id, når træneren ser appen som kunde */
export const useViewing = () => useSyncExternalStore(subscribe, () => viewing?.id ?? null)
/** Er træneren logget ind? Gælder også, mens appen vises som en kunde. */
export const useIsTrainer = () => useSyncExternalStore(subscribe, () => db.profiles.some((p) => p.id === userId && p.role === 'trainer'))

/** Samme udsnit, som adgangsreglerne i supabase/schema.sql giver kunden */
function clientDb(id: string): Db {
  const own = <T extends { clientId?: string | null }>(xs: T[]) => xs.filter((x) => x.clientId === id)
  return structuredClone({
    ...db,
    profiles: db.profiles.filter((p) => p.id === id || p.role === 'trainer'),
    intakes: own(db.intakes),
    programs: own(db.programs).filter((p) => !p.draft),
    nutrition: own(db.nutrition).filter((n) => !n.draft),
    goals: own(db.goals),
    notes: own(db.notes).filter((n) => n.shared),
    bookings: own(db.bookings),
    messages: own(db.messages),
    logs: own(db.logs),
    subscriptions: own(db.subscriptions),
    // Kunden ser de andres møder som optagne tider uden navn
    busy: [...db.busy, ...db.bookings.filter((b) => b.status === 'booket' && b.clientId !== id).map((b) => ({ start: b.start, minutes: b.minutes }))],
  })
}

/** Vælg, hvem appen skal vises som. Visningen starter, når man går til /kunde (se App.tsx). */
export const chooseView = (id: string) => sessionStorage.setItem(VIEW_KEY, id)

/** Starter visningen for den valgte kunde. Falsk, hvis ingen er valgt, eller kunden er slettet. */
export function startView(): boolean {
  const id = sessionStorage.getItem(VIEW_KEY)
  const trainer = db.profiles.some((p) => p.id === userId && p.role === 'trainer')
  if (!trainer || !id || !db.profiles.some((p) => p.id === id && p.role === 'client')) return false
  viewing = { id, db: clientDb(id) }
  emit()
  return true
}

export function endView() {
  viewing = null
  emit()
}

// ---------- Fejl ----------

export function reportError(msg: string) {
  window.dispatchEvent(new CustomEvent('app-error', { detail: msg }))
}

// ---------- Skrivning ----------

type Pending = { table: string; id: string; row: Record<string, unknown> | null; at?: number }
const queue = new Map<string, Pending>()
/** Rækker, vi selv har ændret for nylig. Realtime-ekko for dem ignoreres. */
const recent = new Map<string, number>()
let timer: number | undefined

// Programmer ligger også i browseren, indtil databasen har bekræftet dem. Så overlever de en
// genindlæsning, en lukket fane og et udfald på nettet, og de sendes igen af sig selv.
const UNSAVED = 'energizeme-ikke-gemt:'
const unsaved = new Set<string>()
let failing = false
let retryIn = 5000
type Kept = { by: string | null; at: number; row: Pending['row'] }

function keep(k: string, p: Pending) {
  unsaved.add(k)
  try {
    localStorage.setItem(UNSAVED + k, JSON.stringify({ by: userId, at: p.at!, row: p.row } satisfies Kept))
  } catch {}
}
/** Gemt (eller opgivet). En nyere ændring af samme program bliver liggende. */
function settle(k: string, at?: number) {
  if (!queue.has(k)) unsaved.delete(k)
  try {
    const kept = JSON.parse(localStorage.getItem(UNSAVED + k) ?? 'null') as Kept | null
    if (kept && (at === undefined || kept.at === at)) localStorage.removeItem(UNSAVED + k)
  } catch {}
}
/** Læg programmer, der aldrig nåede databasen, tilbage i spejlet og send dem igen */
function restoreUnsaved() {
  for (const key of Object.keys(localStorage).filter((x) => x.startsWith(UNSAVED))) {
    const k = key.slice(UNSAVED.length)
    let kept: Kept | null = null
    try {
      kept = JSON.parse(localStorage.getItem(key) ?? 'null')
    } catch {}
    if (kept && kept.by !== userId) continue
    const id = k.slice('programs:'.length)
    const server = db.programs.find((p) => p.id === id)
    // Er programmet rettet senere et andet sted, gælder det nyeste
    if (!kept || (server && Date.parse(server.updatedAt) > kept.at)) {
      localStorage.removeItem(key)
      continue
    }
    const rest = db.programs.filter((p) => p.id !== id)
    db = { ...db, programs: kept.row ? [...rest, kept.row.data as Program] : rest }
    enqueue({ table: 'programs', id, row: kept.row, at: kept.at })
  }
}

/** Er programmerne gemt i databasen? 'error' betyder, at der prøves igen. */
export const useSaveState = () => useSyncExternalStore(subscribe, () => (failing ? 'error' : unsaved.size ? 'saving' : 'saved'))

function enqueue(p: Pending) {
  if (preview) return savePreview()
  const k = `${p.table}:${p.id}`
  if (p.table === 'programs') {
    p.at ??= Date.now()
    keep(k, p)
  }
  queue.set(k, p)
  recent.set(k, Date.now())
  window.clearTimeout(timer)
  timer = window.setTimeout(flush, 350)
}

let flushing: Promise<void> = Promise.resolve()
export function flush() {
  // Forhåndsvisningen har sin egen gemme-timer, som ikke må blive afbrudt
  if (preview) return flushing
  window.clearTimeout(timer)
  const batch = [...queue.values()]
  queue.clear()
  if (!batch.length) return flushing
  flushing = flushing.then(async () => {
    let failed = false
    let sent = false
    for (const p of batch) {
      const k = `${p.table}:${p.id}`
      const q = p.row
        ? p.table === 'profiles'
          ? supabase.from('profiles').update(p.row).eq('id', p.id)
          : supabase.from(p.table).upsert(p.row)
        : supabase.from(p.table).delete().eq('id', p.id)
      const { error } = await q
      recent.set(k, Date.now())
      if (p.table === 'programs') {
        // 23503: kunden er slettet, så programmet kan aldrig gemmes
        if (!error || error.code === '23503') {
          sent = true
          settle(k, p.at)
          continue
        }
        console.error(p.table, error)
        failed = true
        // Er der logget ud imens, venter ændringen i browseren til næste login
        if (userId && !queue.has(k)) queue.set(k, p)
        continue
      }
      if (error) {
        console.error(p.table, error)
        reportError('Ændringen kunne ikke gemmes. Tjek din forbindelse og prøv igen.')
      }
    }
    if (failed) {
      if (!failing) reportError('Programmet kunne ikke gemmes på nettet endnu. Det ligger her i browseren, og vi prøver igen.')
      failing = true
      window.clearTimeout(timer)
      timer = window.setTimeout(flush, retryIn)
      retryIn = Math.min(retryIn * 2, 60000)
    } else if (sent) {
      failing = false
      retryIn = 5000
    }
    if (failed || sent) emit()
  })
  return flushing
}
window.addEventListener('beforeunload', () => void flush())
window.addEventListener('online', () => void flush())
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && void flush())

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
const LIB_IDS = new Set(libraryExercises().map((e) => e.id))

function diff(prev: Db, next: Db) {
  for (const d of DOCS) {
    const before = new Map((prev[d.key] as AnyDoc[]).map((x) => [d.id(x), x]))
    const after = new Map((next[d.key] as AnyDoc[]).map((x) => [d.id(x), x]))
    for (const [id, x] of after) {
      if (!same(before.get(id), x)) enqueue({ table: d.table, id, row: { id, client_id: x.clientId ?? null, data: x, updated_at: new Date().toISOString() } })
    }
    for (const id of before.keys()) {
      if (after.has(id)) continue
      // En slettet biblioteksøvelse gemmes som "slettet", ellers dukker den op igen
      if (d.key === 'exercises' && LIB_IDS.has(id)) enqueue({ table: 'exercises', id, row: { id, client_id: null, data: { id, deleted: true } } })
      else enqueue({ table: d.table, id, row: null })
    }
  }
  for (const k of CONFIG) {
    if (!same(prev[k], next[k])) enqueue({ table: 'app_config', id: k, row: { id: k, data: next[k], updated_at: new Date().toISOString() } })
  }
  const before = new Map(prev.profiles.map((p) => [p.id, p]))
  for (const p of next.profiles) {
    const b = before.get(p.id)
    if (b && !same(b, p)) enqueue({ table: 'profiles', id: p.id, row: { name: p.name, email: p.email, phone: p.phone, photo: p.photo ?? null } })
  }
}

/** Kør en ændring på en kopi af data, vis den med det samme og gem den i Supabase. */
export function update<T>(fn: (draft: Db) => T): T {
  if (viewing) {
    const copy = structuredClone(viewing.db)
    const result = fn(copy)
    viewing = { ...viewing, db: copy }
    emit()
    return result
  }
  const draft = structuredClone(db)
  const result = fn(draft)
  const prev = db
  db = draft
  emit()
  diff(prev, draft)
  return result
}

/** Fjern en slettet kunde fra spejlet uden at sende noget til Supabase (databasen har allerede slettet alt). */
export function removeClientLocal(id: string) {
  for (const p of db.programs.filter((x) => x.clientId === id)) {
    queue.delete(`programs:${p.id}`)
    settle(`programs:${p.id}`)
  }
  const next: Db = { ...db, profiles: db.profiles.filter((p) => p.id !== id) }
  for (const d of DOCS) (next as any)[d.key] = (db[d.key] as AnyDoc[]).filter((x) => x.clientId !== id)
  db = next
  emit()
}

// ---------- Læsning ----------

const toSub = (r: any): Subscription => ({
  clientId: r.client_id,
  status: r.status,
  mode: r.mode ?? null,
  packageId: r.package_id ?? null,
  packageName: r.package_name ?? null,
  amount: r.amount ?? null,
  currentPeriodEnd: r.current_period_end ?? null,
  cancelAtPeriodEnd: !!r.cancel_at_period_end,
  hasCustomer: !!r.stripe_customer_id,
})

/** Kundens billede skal være et lille billede gemt i selve profilen, aldrig et link til en fremmed side */
const clientPhoto = (p: unknown) => (typeof p === 'string' && p.length < 400_000 && /^data:image\/(jpeg|png|webp);base64,/.test(p) ? p : undefined)
const toProfile = (r: any): Profile => ({ id: r.id, role: r.role, name: r.name, email: r.email, phone: r.phone, photo: r.role === 'client' ? clientPhoto(r.photo) : r.photo ?? undefined, createdAt: r.created_at })

function mergeExercises(rows: any[]) {
  const own = new Map(rows.map((r) => [r.id as string, r.data]))
  const lib = libraryExercises()
    .filter((e) => !own.get(e.id)?.deleted)
    // Vejledningen kommer altid fra biblioteket, så rettelser i den når alle
    // Har Martin ikke selv sat et videolink ind, bruges bibliotekets video
    .map((e) => (own.has(e.id) ? { ...e, ...own.get(e.id), steps: e.steps, videoUrl: own.get(e.id).videoUrl || e.videoUrl } : e))
  const extra = rows.filter((r) => !LIB_IDS.has(r.id) && !r.data.deleted).map((r) => r.data)
  return [...lib, ...extra]
}

async function loadPublic() {
  const [{ data: cfg }, busy] = await Promise.all([supabase.from('app_config').select('id,data'), loadBusy()])
  const next = { ...db, busy }
  for (const r of cfg ?? []) (next as any)[r.id] = r.id === 'settings' ? readSettings(r.data) : r.data
  db = next
}

async function loadBusy() {
  const from = new Date()
  const to = new Date(Date.now() + 120 * 86400000)
  const { data } = await supabase.rpc('busy_slots', { from_ts: from.toISOString(), to_ts: to.toISOString() })
  return ((data as any[]) ?? []).map((r) => ({ start: new Date(r.start).toISOString(), minutes: r.minutes }))
}

async function loadAll() {
  const results = await Promise.all([
    supabase.from('profiles').select('*'),
    ...DOCS.map((d) => supabase.from(d.table).select('id,data')),
  ])
  const subs = await supabase.from('subscriptions').select('*')
  const err = results.find((r) => r.error)?.error
  if (err) reportError('Kunne ikke hente dine data. Prøv at genindlæse siden.')
  const next: Db = { ...db }
  next.profiles = ((results[0].data as any[]) ?? []).map(toProfile)
  next.subscriptions = ((subs.data as any[]) ?? []).map(toSub)
  DOCS.forEach((d, i) => {
    const rows = (results[i + 1].data as any[]) ?? []
    ;(next as any)[d.key] = d.key === 'exercises' ? mergeExercises(rows) : rows.map((r) => r.data)
  })
  db = next
}

// ---------- Realtime ----------

let channel: ReturnType<typeof supabase.channel> | null = null

// ---------- Notifikationer ----------

/** Noget nyt fra den anden part, som vises som banner øverst (se components/Banners.tsx) */
export type AppNotice = { kind: 'message'; message: Message } | { kind: 'booking' | 'cancel'; booking: Booking }

/** Er ændringen noget nyt fra den anden part? Kaldes før spejlet opdateres. */
function noticeFor(table: string, ev: string, row: any): AppNotice | null {
  // Bannere til træneren hører ikke hjemme i kundens app
  if (viewing || ev === 'DELETE' || !row?.data || row.data.deleted) return null
  const me = db.profiles.find((p) => p.id === userId)
  if (!me) return null
  if (table === 'messages') {
    const m = row.data as Message
    // Kun nye beskeder fra den anden; reaktioner og "læst" er opdateringer af eksisterende
    if (m.from === me.role || db.messages.some((x) => x.id === m.id)) return null
    return { kind: 'message', message: m }
  }
  if (table === 'bookings') {
    const b = row.data as Booking
    const before = db.bookings.find((x) => x.id === b.id)
    if (!before && b.status === 'booket') return { kind: 'booking', booking: b }
    if (before && before.status !== 'aflyst' && b.status === 'aflyst') return { kind: 'cancel', booking: b }
  }
  return null
}

function applyChange(table: string, ev: string, row: any, oldRow: any) {
  const id = (row?.id ?? row?.client_id ?? oldRow?.id ?? oldRow?.client_id) as string
  if (!id) return
  const last = recent.get(`${table}:${id}`) ?? 0
  if (Date.now() - last < 4000 || queue.has(`${table}:${id}`)) return
  const notice = noticeFor(table, ev, row)
  if (notice) queueMicrotask(() => window.dispatchEvent(new CustomEvent<AppNotice>('app-notice', { detail: notice })))
  const next: Db = { ...db }
  if (table === 'subscriptions') {
    const cid = (row?.client_id ?? oldRow?.client_id) as string
    next.subscriptions = db.subscriptions.filter((s) => s.clientId !== cid)
    if (ev !== 'DELETE') next.subscriptions.push(toSub(row))
    db = next
    emit()
    return
  }
  if (table === 'profiles') {
    // Realtime udelader store felter, der ikke er ændret. Behold så det billede, vi har.
    const kept = db.profiles.find((p) => p.id === id)?.photo
    if (ev !== 'DELETE' && row.photo === undefined) row = { ...row, photo: kept }
    next.profiles = ev === 'DELETE' ? db.profiles.filter((p) => p.id !== id) : [...db.profiles.filter((p) => p.id !== id), toProfile(row)]
  } else if (table === 'app_config') {
    if (ev !== 'DELETE') (next as any)[id] = id === 'settings' ? readSettings(row.data) : row.data
  } else {
    const d = DOCS.find((x) => x.table === table)
    if (!d) return
    const list = (db[d.key] as AnyDoc[]).filter((x) => d.id(x) !== id)
    if (ev !== 'DELETE' && !row.data?.deleted) {
      if (d.key === 'exercises') {
        const lib = libraryExercises().find((e) => e.id === id)
        list.push(lib ? { ...lib, ...row.data, steps: lib.steps } : row.data)
      } else list.push(row.data)
    }
    ;(next as any)[d.key] = list
  }
  db = next
  emit()
  if (table === 'bookings') void loadBusy().then((busy) => ((db = { ...db, busy }), emit()))
}

function listen() {
  channel?.unsubscribe()
  channel = supabase
    .channel('db')
    .on('postgres_changes', { event: '*', schema: 'public' }, (p: any) => applyChange(p.table, p.eventType, p.new, p.old))
    .subscribe()
}

// ---------- Login ----------

// ---------- Forhåndsvisning (kun under udvikling) ----------

let preview = false
export const isPreview = () => preview
const PREVIEW_KEY = 'energizeme-preview'
/** Forhåndsvisningen gemmer ændringer i browseren, så de overlever en genindlæsning */
function savePreview() {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify(db))
    } catch {}
  }, 200)
}
/** Forhåndsvisning: lader som om en række kom ind via Realtime, fx en ny besked */
export function previewIncoming(table: 'messages' | 'bookings', data: Message | Booking) {
  if (preview) applyChange(table, 'INSERT', { id: data.id, client_id: data.clientId, data }, null)
}

/** Viser appen med eksempeldata uden login. Intet sendes til Supabase. */
export function startPreview(data: Partial<Db>, id: string) {
  preview = true
  let saved: Partial<Db> = {}
  // /?preview=traener&nulstil starter forfra med eksempeldata
  if (new URLSearchParams(location.search).has('nulstil')) localStorage.removeItem(PREVIEW_KEY)
  try {
    saved = JSON.parse(localStorage.getItem(PREVIEW_KEY) ?? '{}')
  } catch {}
  db = { ...emptyDb(), ...data, ...saved }
  userId = id
  status = 'ready'
  emit()
}

async function onUser(id: string | null) {
  if (preview) return
  if (id === userId && status === 'ready') return
  status = 'loading'
  viewing = null
  if (!id) sessionStorage.removeItem(VIEW_KEY)
  emit()
  userId = id
  await loadPublic()
  if (preview) return
  if (id) {
    await loadAll()
    restoreUnsaved()
    listen()
    void import('../lib/push').then((m) => m.resyncPush())
  } else {
    channel?.unsubscribe()
    channel = null
    // Programmer, der ikke nåede at blive gemt, ligger i browseren til næste login
    for (const k of [...queue.keys()]) if (k.startsWith('programs:')) queue.delete(k)
    unsaved.clear()
    failing = false
    const shared = { trainer: db.trainer, settings: db.settings, availability: db.availability, pricing: db.pricing, busy: db.busy }
    db = { ...emptyDb(), ...shared }
  }
  status = 'ready'
  emit()
}

/** Hent kundens betaling igen, fx efter retur fra Stripe */
export async function refreshSubscriptions() {
  const { data } = await supabase.from('subscriptions').select('*')
  db = { ...db, subscriptions: ((data as any[]) ?? []).map(toSub) }
  emit()
}

export async function refreshBusy() {
  db = { ...db, busy: await loadBusy() }
  emit()
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    recovery = true
    emit()
  }
  // Kald ikke Supabase direkte inde i lytteren (kan låse auth); vent et øjeblik
  if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT')
    window.setTimeout(() => void onUser(session?.user.id ?? null), 0)
})

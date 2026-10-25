export const uid = (prefix = 'id') =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`

export const nowIso = () => new Date().toISOString()

const DAY = 86400000

export function addDays(d: Date, days: number) {
  return new Date(d.getTime() + days * DAY)
}

export function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/** Mandag = 1 … søndag = 7 */
export function isoWeekday(d: Date) {
  return ((d.getDay() + 6) % 7) + 1
}

export function atTime(d: Date, hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const x = new Date(d)
  x.setHours(h, m, 0, 0)
  return x
}

export function minutesOf(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('da-DK', o)
const fDayLong = fmt({ weekday: 'long', day: 'numeric', month: 'long' })
const fDayShort = fmt({ weekday: 'short', day: 'numeric', month: 'short' })
const fDate = fmt({ day: 'numeric', month: 'long', year: 'numeric' })
const fTime = fmt({ hour: '2-digit', minute: '2-digit' })

/** Stort begyndelsesbogstav kun på første ord: "Tirsdag 27. oktober" */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const dayLong = (iso: string | Date) => cap(fDayLong.format(new Date(iso)))
export const dayShort = (iso: string | Date) => fDayShort.format(new Date(iso))
export const dateLong = (iso: string | Date) => fDate.format(new Date(iso))
export const time = (iso: string | Date) => fTime.format(new Date(iso)).replace(':', '.')

export function relative(iso: string) {
  const d = new Date(iso)
  const today = startOfDay(new Date())
  const diff = Math.round((startOfDay(d).getTime() - today.getTime()) / DAY)
  if (diff === 0) return `i dag kl. ${time(d)}`
  if (diff === 1) return `i morgen kl. ${time(d)}`
  if (diff === -1) return `i går kl. ${time(d)}`
  return `${dayShort(d)} kl. ${time(d)}`
}

export function daysAgo(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DAY)
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join('')
}

export function cls(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

/** Værdi til <input type="date"> (åååå-mm-dd) */
export function toDateInput(iso: string) {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 45 → "45 min.", 60 → "1 time", 90 → "1 time 30 min.", 120 → "2 timer" */
export function duration(min: number) {
  const m = Math.round(min)
  if (m < 60) return `${m} min.`
  const h = Math.floor(m / 60)
  const r = m % 60
  const hs = h === 1 ? '1 time' : `${h} timer`
  return r ? `${hs} ${r} min.` : hs
}

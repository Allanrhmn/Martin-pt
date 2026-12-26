// Eksempeldata til at se appen uden login under udvikling: åbn /?preview=kunde eller /?preview=traener.
// Kommer ikke med på den rigtige side (bruges kun, når import.meta.env.DEV er sand).
import { previewIncoming, startPreview } from '../data/store'
import type { Db } from '../data/types'

const now = new Date()
const day = (offset: number, h = 17) => {
  const d = new Date(now)
  d.setDate(d.getDate() + offset)
  d.setHours(h, 0, 0, 0)
  return d.toISOString()
}
const T = 'preview-trainer'
const C = 'preview-client'
const C2 = 'preview-client-2'
const item = (id: string, exerciseId: string, sets = 3, reps = '8-10', load = '') => ({ id, exerciseId, sets, reps, load, restSec: 90, note: '' })
const program = {
  id: 'p1', name: 'Styrke for begyndere, 3 dage', description: '', isTemplate: false, clientId: C, fromTemplateId: null, weeks: 8, progression: '', active: true,
  createdAt: day(-30), updatedAt: day(-30),
  days: [
    { id: 'd1', name: 'Ben og core', items: [item('i1', 'ex-squat', 4, '6-8', '40 kg'), item('i2', 'ex-romanian-deadlift'), item('i3', 'ex-lat-pulldown')] },
    { id: 'd2', name: 'Overkrop', items: [item('i4', 'ex-bench-press', 4, '6-8', '35 kg'), item('i5', 'ex-barbell-row'), item('i6', 'ex-overhead-press')] },
    { id: 'd3', name: 'Helkrop', items: [item('i7', 'ex-deadlift', 3, '5', '60 kg'), item('i8', 'ex-face-pull')] },
  ],
}
const log = (id: string, offset: number, dayId: string, dayName: string, w: number, fb?: string) => ({
  id, clientId: C, programId: 'p1', dayId, dayName, startedAt: day(offset), finishedAt: day(offset, 18), comment: '',
  sets: [1, 2, 3].map((n) => ({ itemId: 'i1', exerciseId: 'ex-squat', setNo: n, weight: w, reps: 8, done: true })),
  ...(fb ? { feedback: { text: fb, createdAt: day(offset + 1, 9), read: false } } : {}),
})

const data: Partial<Db> = {
  profiles: [
    { id: T, role: 'trainer', name: 'Martin', email: 'martin@example.com', phone: '', createdAt: day(-90) },
    { id: C, role: 'client', name: 'Anna Jensen', email: 'anna@example.com', phone: '', createdAt: day(-40) },
    { id: C2, role: 'client', name: 'Jonas Holm', email: 'jonas@example.com', phone: '', createdAt: day(-12) },
  ] as any,
  intakes: [{ clientId: C, createdAt: day(-40), goals: ['Blive stærkere'], goalText: '', obstacles: '', daysPerWeek: 3, sessionMinutes: 60, experience: 'Lidt erfaring', trainingPlaces: ['Fitnesscenter'], hasInjury: false, injuryAreas: [], injuries: '', consentData: true } as any],
  programs: [program as any],
  logs: [
    log('l1', -20, 'd1', 'Ben og core', 30), log('l2', -18, 'd2', 'Overkrop', 30), log('l3', -13, 'd1', 'Ben og core', 32.5),
    log('l4', -11, 'd2', 'Overkrop', 32.5), log('l5', -9, 'd3', 'Helkrop', 35), log('l6', -6, 'd1', 'Ben og core', 35),
    log('l7', -4, 'd2', 'Overkrop', 37.5), log('l8', -1, 'd3', 'Helkrop', 40, 'Flot pas! Husk at holde ryggen neutral i dødløft. Næste gang prøver vi 42,5 kg.'),
  ] as any,
  goals: [
    { id: 'g1', clientId: C, title: 'Squat 60 kg × 5', target: '60 kg × 5', deadline: day(70), done: false, createdAt: day(-30), term: 'long' },
    { id: 'g2', clientId: C, title: 'Squat 45 kg × 8', target: '', deadline: day(10), done: true, createdAt: day(-30), parentId: 'g1', term: 'short' },
    { id: 'g3', clientId: C, title: 'Squat 50 kg × 6', target: '', deadline: day(24), done: false, createdAt: day(-30), parentId: 'g1', term: 'short' },
    { id: 'g4', clientId: C, title: 'Træn 3 gange om ugen i december', target: '12 pas', deadline: day(24), done: false, createdAt: day(-5), term: 'short' },
  ] as any,
  bookings: [
    { id: 'b1', clientId: C, start: day(2, 18), minutes: 30, kind: 'Videokald', status: 'booket', note: 'Opfølgning på programmet', createdAt: day(-3) },
    { id: 'b2', clientId: C2, start: day(0, 19), minutes: 60, kind: 'Opstartsmøde', status: 'booket', note: '', createdAt: day(-2) },
    { id: 'b3', clientId: C, start: day(9, 17), minutes: 30, kind: 'Videokald', status: 'booket', note: '', createdAt: day(-1) },
  ] as any,
  messages: [
    { id: 'm2', clientId: C, from: 'trainer', text: 'Hej Anna! Flot uge. Husk at sende mig en besked, hvis noget driller.', createdAt: day(-2, 9), readByTrainer: true, readByClient: true } as any,
    { id: 'm3', clientId: C, from: 'client', text: 'Tak! Squat føltes tungt i går, men jeg klarede alle sæt.', createdAt: day(-1, 19), readByTrainer: true, readByClient: true } as any,
    { id: 'm4', clientId: C, from: 'trainer', text: 'Martin har startet et videokald. Deltag her: https://energizeme.daily.co/anna', createdAt: new Date(now.getTime() - 10 * 60000).toISOString(), readByTrainer: true, readByClient: true } as any,
    { id: 'm1', clientId: C2, from: 'client', text: 'Hej Martin, glæder mig til i aften!', createdAt: day(0, 10), readByTrainer: false, readByClient: true } as any,
  ],
  nutrition: [
    {
      clientId: C, calories: 2100, protein: 130, carbs: 220, fat: 70, guidance: 'Spis protein til hvert måltid, og drik vand til maden.', updatedAt: day(-6),
      meals: [
        { id: 'k1', name: 'Morgenmad', time: '07.00', text: '', items: [{ id: 'f1', food: 'Skyr', grams: 250, kcal: 158, protein: 27.5, carbs: 10, fat: 0.5 }, { id: 'f2', food: 'Havregryn', grams: 50, kcal: 185, protein: 6.5, carbs: 30, fat: 3.5 }] },
        { id: 'k2', name: 'Aftensmad', time: '18.30', text: 'Kylling, ris og grøntsager. Fyld halvdelen af tallerkenen med grønt.', items: [] },
      ],
    } as any,
  ],
  notes: [{ id: 'n1', clientId: C, text: 'Godt første måned. Vi øger vægten lidt hver uge, så længe teknikken holder.', shared: true, createdAt: day(-2) } as any],
}

export function runPreview(who: string) {
  startPreview(data, who === 'traener' ? T : C)
  // &banner viser notifikationsbannere: en besked og en booking, som om de kom fra den anden
  if (!new URLSearchParams(location.search).has('banner')) return
  const trainer = who === 'traener'
  const at = () => new Date().toISOString()
  const msg = (id: string, text: string) => ({
    id: `${id}-${Date.now()}`, clientId: C, from: trainer ? 'client' : 'trainer', text, createdAt: at(), readByTrainer: false, readByClient: false,
  }) as any
  setTimeout(() => previewIncoming('messages', msg('demo1', trainer ? 'Hej Martin! Kan vi rykke torsdagens træning til kl. 18? Jeg har et møde, der trækker ud.' : 'Flot pas i går! Næste gang prøver vi 42,5 kg i squat.')), 1200)
  setTimeout(() => previewIncoming('bookings', { id: `demo-b-${Date.now()}`, clientId: C, start: day(3, 17), minutes: 30, kind: 'Videokald', status: 'booket', note: '', createdAt: at() } as any), 3200)
}

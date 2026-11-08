import { SPRITES } from '../data/sprites.generated'
// Billeder ligger i public/img. Træningsfotos er fra Unsplash (gratis licens) og Club Performance.
import type { MuscleGroup } from '../data/types'

const IMG = 'img/'
export const img = (name: string) => `${IMG}${name}.webp`

export const photos = {
  hero: img('martin-hero3'),
  martin: img('martin-portrait'),
  trainer: img('trainer-spot'),
  login: img('cp-night'),
  signup: img('cp-training'),
  dark: img('squat-dark'),
  group: img('group-class'),
  food: [img('food-1'), img('food-2')],
}

const GROUP: Record<MuscleGroup, string> = {
  Bryst: 'g-bryst',
  Ryg: 'g-ryg',
  Skuldre: 'day-press',
  Arme: 'g-arme',
  Ben: 'day-lower',
  'Baller og hofter': 'g-baller',
  Core: 'g-core',
  Kondition: 'g-kondition',
  Udstrækning: 'g-core',
}
export const groupPhoto = (g: MuscleGroup) => img(GROUP[g] ?? 'g-gym')

/** Foto til en programdag ud fra navnet */
export function dayPhoto(name: string, index: number) {
  if (/under|ben|lower/i.test(name)) return img('day-lower')
  if (/over|upper/i.test(name)) return img('day-upper')
  return img(['day-press', 'day-curl', 'squat-dark', 'day-upper'][index % 4]!)
}

export const bg = (url: string) => ({ backgroundImage: `url("${url}")` })

/** Tegning (3 billeder i én fil) fra Workout Guide, eller null for egne øvelser */
export const exerciseArt = (slug?: string) => {
  const s = slug ? SPRITES[slug] : undefined
  if (!s) return null
  const [sheet, row, rows] = s
  return { url: `sprites/ex-${sheet}.webp`, size: `300% ${rows * 100}%`, y: rows > 1 ? `${(row / (rows - 1)) * 100}%` : '0%' }
}

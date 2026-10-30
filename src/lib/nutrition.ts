import type { FoodItem, Meal, NutritionPlan } from '../data/types'
import { findFood } from '../data/foods'

export type Macros = { kcal: number; protein: number; carbs: number; fat: number }
const r1 = (n: number) => Math.round(n * 10) / 10

/** Regn makroer ud fra fødevaretabellen, hvis fødevaren findes der */
export function fillFromFood(it: FoodItem): FoodItem {
  const f = findFood(it.food)
  if (!f || it.grams == null) return it
  // Omregn mellem gram og ml, hvis mængden er i en anden enhed end tabellens
  const base = f.unit ?? 'g'
  const unit = it.unit ?? base
  const d = f.density ?? 1
  const amount = unit === base ? it.grams : unit === 'ml' ? it.grams * d : it.grams / d
  const k = amount / 100
  return { ...it, kcal: Math.round(f.kcal * k), protein: r1(f.protein * k), carbs: r1(f.carbs * k), fat: r1(f.fat * k) }
}

export function sumItems(items: FoodItem[] = []): Macros {
  return items.reduce(
    (s, i) => ({ kcal: s.kcal + (i.kcal ?? 0), protein: s.protein + (i.protein ?? 0), carbs: s.carbs + (i.carbs ?? 0), fat: s.fat + (i.fat ?? 0) }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export const mealTotals = (m: Meal) => sumItems(m.items)

export function dayTotals(p: NutritionPlan): Macros {
  return sumItems(p.meals.flatMap((m) => m.items ?? []))
}

export const hasItems = (p: NutritionPlan) => p.meals.some((m) => (m.items ?? []).length > 0)

export const fmt = (n: number) => (Math.round(n) === n ? n : r1(n)).toLocaleString('da-DK')

export const unitOf = (it: FoodItem) => it.unit ?? findFood(it.food)?.unit ?? 'g'

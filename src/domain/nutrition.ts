import { ALLERGEN_TAGS, FOODS } from './foods.data';
import type { Avoid, DayLog, Entry, Food, MealKey } from './types';
import { MEALS } from './types';

export const r1 = (n: number) => Math.round(n * 10) / 10;
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

export function entryOf(food: Food, grams: number): Entry {
  return {
    id: uid(),
    fid: food.id,
    n: food.n,
    g: r1(grams),
    k: r1((food.k * grams) / 100),
    p: r1((food.p * grams) / 100),
    c: r1((food.c * grams) / 100),
    f: r1((food.f * grams) / 100),
  };
}

export const emptyDay = (): DayLog => ({
  meals: { desayuno: [], almuerzo: [], merienda: [], cena: [] },
  water: 0,
  u: 0,
});

export interface Macros { k: number; p: number; c: number; f: number }

export function dayTotals(d: DayLog | undefined): Macros {
  const t = { k: 0, p: 0, c: 0, f: 0 };
  if (!d) return t;
  for (const m of MEALS) for (const e of d.meals[m] ?? []) {
    t.k += e.k; t.p += e.p; t.c += e.c; t.f += e.f;
  }
  return t;
}

export const dayHasFood = (d: DayLog | undefined) => !!d && MEALS.some((m) => (d.meals[m] ?? []).length > 0);

// ---- Alérgenos ----
const FOOD_TAGS: Record<string, Avoid[]> = {};
for (const [tag, ids] of Object.entries(ALLERGEN_TAGS)) {
  for (const id of ids) (FOOD_TAGS[id] ??= []).push(tag as Avoid);
}
export const tagsOf = (foodId: string): Avoid[] => FOOD_TAGS[foodId] ?? [];
export const conflicts = (foodId: string, avoid: Avoid[]): Avoid[] => tagsOf(foodId).filter((t) => avoid.includes(t));
/** Igual que `conflicts`, pero también considera los alérgenos declarados en productos de supermercado. */
export const foodConflicts = (food: Pick<Food, 'id' | 'tags'>, avoid: Avoid[]): Avoid[] =>
  [...new Set([...tagsOf(food.id), ...(food.tags ?? [])])].filter((t) => avoid.includes(t));

export const normText = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function searchFoods(query: string, custom: Food[], limit = 60): Food[] {
  const q = normText(query.trim());
  const all = [...custom, ...Object.values(FOODS)];
  if (!q) return all.slice(0, limit);
  return all
    .filter((f) => normText(f.n).includes(q))
    .sort((a, b) => Number(normText(b.n).startsWith(q)) - Number(normText(a.n).startsWith(q)))
    .slice(0, limit);
}

/** Texto de porción aproximada, p. ej. "≈ 3 huevos". */
export function approxPortion(foodId: string, grams: number): string {
  const u = FOODS[foodId]?.u;
  if (!u) return '';
  const n = Math.round((grams / u[2]) * 2) / 2;
  if (n < 0.5) return '';
  return `≈ ${n.toLocaleString('es')} ${n === 1 ? u[0] : u[1]}`;
}

export type { MealKey };

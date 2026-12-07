import { FOODS, SHOPPING_CATEGORIES } from './foods.data';
import { TEMPLATES, type Template } from './templates.data';
import { conflicts, entryOf, r1, type Macros } from './nutrition';
import { shift, today } from './dates';
import type { Avoid, Diet, Entry, MealKey, WeekPlan } from './types';
import { MEALS } from './types';

/** Reparto de calorías por comida. */
export const MEAL_SHARE: Record<MealKey, number> = { desayuno: 0.25, almuerzo: 0.35, merienda: 0.12, cena: 0.28 };

export interface Restrictions { diet: Diet; avoid: Avoid[] }

const templateOk = (t: Template, r: Restrictions) =>
  (r.diet !== 'veg' || !!t.veg) && t.i.every(([id]) => conflicts(id, r.avoid).length === 0);

/** Índices de plantillas válidas para una comida según dieta y alergias. */
export const slotOptions = (slot: MealKey, r: Restrictions): number[] =>
  TEMPLATES[slot].map((_, i) => i).filter((i) => templateOk(TEMPLATES[slot][i], r));

/** Cuántas sugerencias distintas se muestran por comida. */
export const SUGGESTIONS = 3;

/**
 * Elige hasta `SUGGESTIONS` plantillas distintas para una comida, evitando `avoid` (las que ya se mostraban)
 * mientras queden suficientes. Si tus restricciones dejan menos opciones, se muestran las que haya.
 */
export function pickSuggestions(slot: MealKey, r: Restrictions, avoid: number[] = [], rnd: () => number = Math.random): number[] {
  const all = slotOptions(slot, r);
  let pool = all.filter((i) => !avoid.includes(i));
  if (pool.length < Math.min(SUGGESTIONS, all.length)) pool = all.slice();
  return shuffle(pool, rnd).slice(0, SUGGESTIONS);
}

export interface BuiltMeal { name: string; items: Entry[]; sum: Macros; empty: boolean }

/** Escala una plantilla para que la comida cubra su parte de las calorías diarias. */
export function buildMeal(slot: MealKey, idx: number | null, dailyKcal: number): BuiltMeal {
  const t = idx == null ? undefined : TEMPLATES[slot][idx];
  if (!t) {
    return { name: 'Sin sugerencias para tus restricciones: agrega tu comida manualmente.', items: [], sum: { k: 0, p: 0, c: 0, f: 0 }, empty: true };
  }
  const target = MEAL_SHARE[slot] * dailyKcal;
  const base = t.i.reduce((a, [id, g]) => a + (FOODS[id].k * g) / 100, 0);
  const factor = Math.min(1.8, Math.max(0.6, target / base));
  const items = t.i.map(([id, g]) => entryOf(FOODS[id], Math.max(5, Math.round((g * factor) / 5) * 5)));
  const sum = items.reduce((a, e) => ({ k: a.k + e.k, p: a.p + e.p, c: a.c + e.c, f: a.f + e.f }), { k: 0, p: 0, c: 0, f: 0 });
  return { name: t.n, items, sum, empty: false };
}

export const restrictionsKey = (r: Restrictions) => `${r.diet}|${[...r.avoid].sort().join(',')}`;

function shuffle<T>(a: T[], rnd: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Semana variada: ninguna comida se repite en días consecutivos. */
export function generateWeek(r: Restrictions, rnd: () => number = Math.random): WeekPlan {
  const days = Array.from({ length: 7 }, () => ({}) as Record<MealKey, number | null>);
  for (const m of MEALS) {
    const options = slotOptions(m, r);
    if (!options.length) { days.forEach((d) => (d[m] = null)); continue; }
    let pool: number[] = [];
    let last = -1;
    for (let i = 0; i < 7; i++) {
      if (!pool.length) pool = shuffle(options.slice(), rnd);
      let k = pool.findIndex((x) => x !== last);
      if (k < 0) k = 0;
      last = pool.splice(k, 1)[0];
      days[i][m] = last;
    }
  }
  return { start: today(), diet: r.diet, av: restrictionsKey(r).split('|')[1], days, checked: {} };
}

export const weekDate = (w: WeekPlan, i: number) => shift(w.start, i);

export interface ShopCategory { cat: string; items: { fid: string; n: string; g: number }[] }

export function shoppingList(week: WeekPlan, dailyKcal: number): ShopCategory[] {
  const total: Record<string, number> = {};
  for (const d of week.days) for (const m of MEALS) {
    for (const e of buildMeal(m, d[m], dailyKcal).items) total[e.fid] = (total[e.fid] ?? 0) + e.g;
  }
  const known = new Set(Object.values(SHOPPING_CATEGORIES).flat());
  const mk = (id: string) => ({ fid: id, n: FOODS[id].n, g: Math.round(total[id] / 5) * 5 });
  const out: ShopCategory[] = [];
  for (const [cat, ids] of Object.entries(SHOPPING_CATEGORIES)) {
    const items = ids.filter((id) => total[id]).map(mk);
    if (items.length) out.push({ cat, items });
  }
  const rest = Object.keys(total).filter((id) => !known.has(id)).map(mk);
  if (rest.length) out.push({ cat: 'Otros', items: rest });
  return out;
}

export const sumKcal = (items: Entry[]) => r1(items.reduce((a, e) => a + e.k, 0));

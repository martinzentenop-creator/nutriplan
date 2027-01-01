import { ALIASES, ALLERGEN_TAGS, FOODS } from './foods.data';
import type { Avoid, DayLog, Entry, Food, MealKey } from './types';
import { shift } from './dates';
import { isLiquid, measure } from './liquids';
import { scaleMicros } from './micros';
import { MEALS } from './types';

export const r1 = (n: number) => Math.round(n * 10) / 10;
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

export function entryOf(food: Food, grams: number): Entry {
  return {
    id: uid(),
    fid: food.id,
    n: food.n,
    ...(food.ml == null ? {} : { ml: food.ml }),
    g: r1(grams),
    k: r1((food.k * grams) / 100),
    p: r1((food.p * grams) / 100),
    c: r1((food.c * grams) / 100),
    f: r1((food.f * grams) / 100),
    ...(food.fi == null ? {} : { fi: r1((food.fi * grams) / 100) }),
    ...(food.mi ? { mi: scaleMicros(food.mi, grams / 100) } : {}),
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

/** Fibra del día, o null si se desconoce la de una parte importante de lo que comiste (más del 40 % de las calorías). */
export function dayFiber(d: DayLog | undefined): number | null {
  let k = 0, known = 0, fi = 0;
  if (d) for (const m of MEALS) for (const e of d.meals[m] ?? []) { k += e.k; if (e.fi != null) { known += e.k; fi += e.fi; } }
  return k > 0 && known / k >= 0.6 ? fi : null;
}

/** Una porción de una comida que rinde varias (con menos de 1, la agranda). */
export const portionOf = <T extends Pick<Entry, 'g' | 'k' | 'p' | 'c' | 'f' | 'fi' | 'mi'>>(items: T[], portions: number): T[] => items.map((e) => ({
  ...e, g: r1(e.g / portions), k: r1(e.k / portions), p: r1(e.p / portions), c: r1(e.c / portions), f: r1(e.f / portions), ...(e.fi == null ? {} : { fi: r1(e.fi / portions) }), ...(e.mi ? { mi: scaleMicros(e.mi, 1 / portions) } : {}),
}));

/** Nombre corto para una comida a partir de sus alimentos: "Arroz, pollo y ensalada". */
export function mealName(items: Entry[]): string {
  const short = [...new Set(items.map((e) => e.n.replace(/\s*[(/].*$/, '').split(' ').slice(0, 2).join(' ').toLowerCase().replace(/ (de|con|en|y|sin|cocid[oa]s?|crud[oa]s?|enter[oa]s?)$/, '')))].slice(0, 3);
  const s = short.length > 1 ? `${short.slice(0, -1).join(', ')} y ${short[short.length - 1]}` : short[0] ?? '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Comida que toca según la hora. */
export const mealAt = (hour: number): MealKey => (hour < 5 ? 'cena' : hour < 11 ? 'desayuno' : hour < 16 ? 'almuerzo' : hour < 19 ? 'merienda' : 'cena');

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
  // Primero lo que empieza así, después lo que tiene una palabra que empieza así.
  const rank = (f: Food) => (normText(f.n).startsWith(q) ? 2 : ` ${normText(f.n)} ${ALIASES[f.id] ?? ''}`.includes(` ${q}`) ? 1 : 0);
  return all
    .filter((f) => normText(f.n).includes(q) || ALIASES[f.id]?.includes(q))
    .sort((a, b) => rank(b) - rank(a))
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

/** Cantidad que se agrega con un toque: una unidad si el alimento la tiene; si no, 100 g o un vaso de 200 ml. */
export function defaultPortion(f: Pick<Food, 'n' | 'ml' | 'u'>): { g: number; label: string } {
  const ml = isLiquid(f), g = f.u?.[2] ?? (ml ? 200 : 100);
  return { g, label: f.u && !ml ? `1 ${f.u[0]}` : measure(g, ml) };
}

/** Cantidad legible: los líquidos siempre en ml; lo demás, "2 huevos" si calza con medias unidades o, si no, los gramos. */
export function amountLabel(e: Pick<Entry, 'n' | 'g' | 'ml'>, u?: Food['u']): string {
  const g = e.g;
  if (isLiquid(e)) return measure(g, true);
  const n = u ? Math.round((g / u[2]) * 2) / 2 : 0;
  if (u && n >= 0.5 && Math.abs(n * u[2] - g) < 0.06) return `${n.toLocaleString('es')} ${n <= 1 ? u[0] : u[1]}`;
  return measure(g, false);
}

/** Reconstruye el alimento (valores por 100 g) desde algo ya registrado, p. ej. lo que estimó la IA. */
export const foodOfEntry = (e: Entry): Food => ({
  id: e.fid, n: e.n, ...(e.img ? { img: e.img } : {}), ...(e.ml == null ? {} : { ml: e.ml }), k: (e.k / e.g) * 100, p: (e.p / e.g) * 100, c: (e.c / e.g) * 100, f: (e.f / e.g) * 100, ...(e.fi == null ? {} : { fi: (e.fi / e.g) * 100 }), ...(e.mi ? { mi: scaleMicros(e.mi, 100 / e.g) } : {}),
});

/** Lo último que registraste, sin repetir: primero lo de esta comida y después lo de las demás. */
export function recentEntries(log: Record<string, DayLog>, meal: MealKey, limit = 8, maxDays = 60): Entry[] {
  const days = Object.keys(log).sort().reverse().slice(0, maxDays);
  const seen = new Set<string>(), out: Entry[] = [];
  for (const m of [meal, ...MEALS.filter((x) => x !== meal)]) for (const d of days) for (const e of [...(log[d].meals[m] ?? [])].reverse()) {
    const key = normText(e.n);
    if (seen.has(key)) continue;
    seen.add(key); out.push(e);
    if (out.length >= limit) return out;
  }
  return out;
}

/** La misma comida del último día en que la registraste (hasta una semana atrás). */
export function lastMeal(log: Record<string, DayLog>, meal: MealKey, date: string): { date: string; items: Entry[] } | null {
  for (let i = 1; i <= 7; i++) {
    const d = shift(date, -i), items = log[d]?.meals[meal] ?? [];
    if (items.length) return { date: d, items };
  }
  return null;
}

/** ¿Lo escrito describe una comida ("2 huevos y pan con palta") en vez de un producto ("leche colun")? */
export const looksLikeMeal = (text: string): boolean => {
  const t = normText(text.trim());
  return t.split(/\s+/).length >= 4 || (/\s/.test(t) && (/^\d|,/.test(t) || /\s(y|con|mas)\s/.test(t)));
};

export type { MealKey };

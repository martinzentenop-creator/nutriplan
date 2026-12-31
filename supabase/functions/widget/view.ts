// Lo que muestra el widget de un día, a partir de lo guardado en la cuenta. Sin dependencias: también lo prueba la app.
type Entry = { k?: number; p?: number; c?: number; f?: number };
type Day = { meals?: Record<string, Entry[]>; water?: number; ex?: { k?: number }[]; sup?: Record<string, number> };
type Supp = { id: string; n: string; dose?: string; x: number; d: string };
export type Main = {
  profile?: { activity?: string; tdee?: number } | null;
  targets?: { kcal: number; prot: number; carb: number; fat: number; water: number } | null;
  supps?: Supp[];
};
export type Change = { water: number; sup: Record<string, number> };

const MEALS = ['desayuno', 'almuerzo', 'merienda', 'cena'];
const MAX_WATER = 30;
const sum = (es: Entry[], key: keyof Entry) => es.reduce((a, e) => a + (e[key] ?? 0), 0);
const entries = (d?: Day | null) => MEALS.flatMap((m) => d?.meals?.[m] ?? []);

export const waterOf = (d: Day | null | undefined, ch?: Change | null) => Math.max(0, Math.min(MAX_WATER, (d?.water ?? 0) + (ch?.water ?? 0)));

/** `week`: los días anteriores que haya, por fecha. */
export function widgetView(main: Main | null, days: Record<string, Day>, ch: Change | null, day: string, week: string[]) {
  const T = main?.targets;
  if (!T) return null;
  const d = days[day], es = entries(d), taken = { ...d?.sup, ...ch?.sup };
  // Igual que en la app: quien ya cuenta su actividad en la meta suma solo la mitad del ejercicio.
  const pct = main!.profile?.activity === 'sed' && !main!.profile?.tdee ? 1 : 0.5;
  const credit = Math.round((d?.ex ?? []).reduce((a, x) => a + (x.k ?? 0), 0) * pct);
  return {
    base: T.kcal, goal: T.kcal + credit, k: Math.round(sum(es, 'k')),
    p: [Math.round(sum(es, 'p')), T.prot], c: [Math.round(sum(es, 'c')), T.carb], f: [Math.round(sum(es, 'f')), T.fat],
    water: waterOf(d, ch), waterGoal: T.water,
    meals: MEALS.map((m) => Math.round(sum(d?.meals?.[m] ?? [], 'k'))),
    sup: (main!.supps ?? []).filter((s) => s.d <= day || taken[s.id]).slice(0, 20).map((s) => ({ id: s.id, n: s.n, dose: s.dose ?? '', x: s.x, t: Math.max(0, Math.min(s.x, taken[s.id] ?? 0)) })),
    week: week.map((w) => Math.round(sum(entries(days[w]), 'k'))),
  };
}

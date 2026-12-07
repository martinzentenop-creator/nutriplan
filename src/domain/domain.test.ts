import { describe, expect, it } from 'vitest';
import { GLASS_ML, calcTargets, refreshTargets, weeksToTarget } from './calc';
import { ALLERGEN_TAGS, AVOID_LABELS, FOODS } from './foods.data';
import { buildMeal, generateWeek, pickSuggestions, shoppingList, slotOptions, SUGGESTIONS } from './menu';
import { conflicts, dayTotals, emptyDay, entryOf, searchFoods } from './nutrition';
import { TEMPLATES } from './templates.data';
import { EMPTY_STRAVA, burnedOn, creditOn, groupByDay, needsFetch, sportLabel, type StravaAct, type StravaState } from './strava';
import { MEALS, type Avoid } from './types';

const base = { sex: 'm', age: 28, height: 175, weight: 82, activity: 'mod', goal: 'lose', pace: 'mod' } as const;

describe('calcTargets', () => {
  it('calcula Mifflin-St Jeor y aplica déficit', () => {
    const t = calcTargets(base);
    expect(t.bmr).toBe(1779);
    expect(t.tdee).toBe(2757);
    expect(t.kcal).toBe(2210);
    expect(t.prot).toBe(164);
    expect(t.rate).toBeLessThan(0);
  });
  it('respeta el mínimo de seguridad', () => {
    const t = calcTargets({ ...base, sex: 'f', age: 60, height: 150, weight: 50, activity: 'sed', pace: 'fast' });
    expect(t.floored).toBe(true);
    expect(t.kcal).toBe(1200);
  });
  it('macros suman aprox. las calorías', () => {
    const t = calcTargets(base);
    expect(Math.abs(t.prot * 4 + t.carb * 4 + t.fat * 9 - t.kcal)).toBeLessThan(15);
  });
  it('el vaso de agua es de 200 ml', () => {
    expect(GLASS_ML).toBe(200);
    expect(calcTargets(base).water).toBe(Math.ceil((35 * 82) / 200));
  });
  it('actualiza el agua de objetivos guardados con el vaso de 250 ml', () => {
    const t = { ...calcTargets(base), water: Math.ceil((35 * 82) / 250) };
    expect(refreshTargets({ profile: { ...base, name: '', target: null, diet: 'omni', avoid: [] }, targets: t }).targets!.water).toBe(15);
  });
  it('estima semanas hasta el peso objetivo', () => {
    const t = calcTargets(base);
    expect(weeksToTarget({ goal: 'lose', weight: 82, target: 75 }, t)).toBeGreaterThan(5);
    expect(weeksToTarget({ goal: 'lose', weight: 82, target: 90 }, t)).toBeNull();
  });
});

describe('datos', () => {
  it('todas las etiquetas y plantillas apuntan a alimentos existentes', () => {
    for (const ids of Object.values(ALLERGEN_TAGS)) for (const id of ids) expect(FOODS[id], id).toBeDefined();
    for (const slot of MEALS) for (const t of TEMPLATES[slot]) for (const [id] of t.i) expect(FOODS[id], id).toBeDefined();
  });
  it('macros por 100 g son físicamente posibles', () => {
    for (const f of Object.values(FOODS)) expect(f.p + f.c + f.f, f.id).toBeLessThanOrEqual(100.5);
  });
});

describe('menús con restricciones', () => {
  const tags = Object.keys(AVOID_LABELS) as Avoid[];
  it('toda combinación de alergias deja al menos una opción por comida', () => {
    for (const diet of ['omni', 'veg'] as const) for (let mask = 0; mask < 1 << tags.length; mask++) {
      const avoid = tags.filter((_, i) => (mask >> i) & 1);
      for (const m of MEALS) expect(slotOptions(m, { diet, avoid }).length, `${diet} ${avoid} ${m}`).toBeGreaterThan(0);
    }
  });
  it('nunca sugiere alimentos que conflictúan', () => {
    const avoid: Avoid[] = ['lactosa', 'gluten', 'pescado'];
    const week = generateWeek({ diet: 'omni', avoid });
    for (const d of week.days) for (const m of MEALS) for (const e of buildMeal(m, d[m], 2000).items) expect(conflicts(e.fid, avoid)).toEqual([]);
    for (const c of shoppingList(week, 2000)) for (const i of c.items) expect(conflicts(i.fid, avoid)).toEqual([]);
  });
  it('una comida escalada se acerca a su parte de calorías', () => {
    const idx = slotOptions('almuerzo', { diet: 'omni', avoid: [] })[0];
    const m = buildMeal('almuerzo', idx, 2000);
    expect(m.sum.k).toBeGreaterThan(700 * 0.6);
    expect(m.sum.k).toBeLessThan(700 * 1.8);
  });
  it('la semana no repite una comida en días consecutivos', () => {
    const w = generateWeek({ diet: 'omni', avoid: [] });
    for (const m of MEALS) for (let i = 1; i < 7; i++) expect(w.days[i][m]).not.toBe(w.days[i - 1][m]);
  });
});

describe('3 sugerencias por comida', () => {
  it('da 3 opciones distintas y válidas para cada comida', () => {
    for (const m of MEALS) {
      const r = { diet: 'omni' as const, avoid: [] as Avoid[] };
      const picks = pickSuggestions(m, r);
      expect(picks).toHaveLength(SUGGESTIONS);
      expect(new Set(picks).size).toBe(SUGGESTIONS);
      const ok = slotOptions(m, r);
      picks.forEach((i) => expect(ok).toContain(i));
    }
  });
  it('al pedir otras evita las anteriores mientras haya opciones', () => {
    const r = { diet: 'omni' as const, avoid: [] as Avoid[] };
    const first = pickSuggestions('almuerzo', r);
    const next = pickSuggestions('almuerzo', r, first);
    expect(next.some((i) => first.includes(i))).toBe(false);
  });
  it('respeta alergias y dieta, y muestra menos si hay pocas opciones', () => {
    const r = { diet: 'veg' as const, avoid: ['lactosa', 'huevo', 'gluten'] as Avoid[] };
    for (const m of MEALS) {
      const picks = pickSuggestions(m, r);
      const ok = slotOptions(m, r);
      expect(picks.length).toBe(Math.min(SUGGESTIONS, ok.length));
      picks.forEach((i) => expect(ok).toContain(i));
    }
  });
});

describe('Strava', () => {
  const act = (id: string, d: string, k: number | null): StravaAct => ({ id, n: 'Carrera', sp: 'Run', k, min: 30, km: 5, d });
  const st = (over: Partial<StravaState> = {}): StravaState => ({ ...EMPTY_STRAVA, on: true, days: { '2026-12-05': [act('1', '2026-12-05', 1000), act('2', '2026-12-05', null), act('3', '2026-12-05', 501)] }, at: 1000, ...over });

  it('suma solo las calorías informadas (sin inventar las que faltan)', () => {
    expect(burnedOn(st(), '2026-12-05')).toBe(1501);
    expect(burnedOn(st(), '2026-12-06')).toBe(0);
  });
  it('suma a la meta el porcentaje elegido, y nada si no está conectado', () => {
    expect(creditOn(st({ pct: 100 }), '2026-12-05')).toBe(1501);
    expect(creditOn(st({ pct: 50 }), '2026-12-05')).toBe(751);
    expect(creditOn(st({ pct: 0 }), '2026-12-05')).toBe(0);
    expect(creditOn(st({ on: false }), '2026-12-05')).toBe(0);
  });
  it('decide cuándo volver a consultar', () => {
    expect(needsFetch(st({ on: false }), '2026-12-05', '2026-12-07', 5000)).toBe(false);
    expect(needsFetch(st(), '2026-12-05', '2026-12-07', 5000)).toBe(false);   // día pasado ya guardado
    expect(needsFetch(st(), '2026-12-04', '2026-12-07', 5000)).toBe(true);    // día pasado sin datos
    expect(needsFetch(st({ at: 1000 }), '2026-12-07', '2026-12-07', 1000 + 700_000)).toBe(true);  // hoy, viejo
    expect(needsFetch(st({ at: 1000 }), '2026-12-07', '2026-12-07', 1000 + 60_000)).toBe(false);  // hoy, reciente
  });
  it('agrupa por día y deja vacíos los días sin actividad', () => {
    const g = groupByDay([act('1', '2026-12-05', 10), act('2', '2026-12-09', 20)], '2026-12-04', '2026-12-06', ['2026-12-04', '2026-12-05', '2026-12-06']);
    expect(Object.keys(g)).toEqual(['2026-12-04', '2026-12-05', '2026-12-06']);
    expect(g['2026-12-05']).toHaveLength(1);
    expect(g['2026-12-04']).toEqual([]);
  });
  it('traduce deportes conocidos y formatea los demás', () => {
    expect(sportLabel('Run')).toBe('Carrera');
    expect(sportLabel('StandUpPaddling')).toBe('Stand Up Paddling');
    expect(sportLabel('')).toBe('Actividad');
  });
});

describe('diario y búsqueda', () => {
  it('suma los totales del día', () => {
    const d = emptyDay();
    d.meals.desayuno.push(entryOf(FOODS.huevo, 100), entryOf(FOODS.banana, 100));
    const t = dayTotals(d);
    expect(Math.round(t.k)).toBe(232);
  });
  it('busca sin tildes y prioriza coincidencias al inicio', () => {
    const r = searchFoods('huevo', []);
    expect(r[0].id).toBe('huevo');
    expect(searchFoods('platano', []).length).toBeGreaterThan(0);
  });
});

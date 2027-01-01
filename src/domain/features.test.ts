import { fixedSupps } from './supplements';
import { describe, expect, it } from 'vitest';
import { suggestAdjustment, weightSlope } from './adaptive';
import { calcTargets, minHealthyWeight } from './calc';
import { shift } from './dates';
import { exerciseKcal, exercisePct } from './exercise';
import { FOODS } from './foods.data';
import { buildMeal } from './menu';
import { dayFiber, emptyDay, entryOf, foodOfEntry, mealAt, mealName, portionOf } from './nutrition';
import { RECIPES } from './recipes.data';
import { mainPart, mergeRemote, type MainPart } from './sync';
import { TEMPLATES } from './templates.data';
import type { AppState, DayLog, Profile, WeightEntry } from './types';

const P: Profile = { name: '', goal: 'lose', sex: 'm', age: 30, height: 175, weight: 80, activity: 'light', pace: 'mod', target: 72, diet: 'omni', avoid: [] };
const T = calcTargets(P), NOW = '2026-06-30';
const history = (kcal: number, perWeek: number, days = 28, everyDay = 1) => {
  const log: Record<string, DayLog> = {}, weights: WeightEntry[] = [];
  for (let i = 0; i <= days; i++) {
    const d = shift(NOW, i - days);
    if (i % everyDay === 0) log[d] = { ...emptyDay(), meals: { ...emptyDay().meals, almuerzo: [{ id: d, fid: 'x', n: 'x', g: 100, k: kcal, p: 0, c: 0, f: 0 }] } };
    if (i % 4 === 0) weights.push({ d, w: 80 + (perWeek / 7) * i + (i % 8 ? 0.2 : -0.2) });
  }
  return { log, weights };
};

describe('meta adaptativa', () => {
  it('la tendencia del peso ignora el ruido diario', () => {
    expect(weightSlope(history(2000, -0.5).weights) * 7).toBeCloseTo(-0.5, 1);
  });
  it('si bajas más lento de lo esperado, propone comer menos', () => {
    const { log, weights } = history(T.kcal, 0);
    const a = suggestAdjustment(P, T, weights, log, NOW)!;
    expect(a.kcal).toBeLessThan(T.kcal);
    expect(T.kcal - a.kcal).toBeLessThanOrEqual(260);
    expect(calcTargets({ ...P, tdee: a.tdee }).kcal).toBe(a.kcal);
  });
  it('si bajas demasiado rápido, propone comer más', () => {
    const { log, weights } = history(T.kcal, -1);
    expect(suggestAdjustment(P, T, weights, log, NOW)!.kcal).toBeGreaterThan(T.kcal);
  });
  it('no propone nada si vas bien, faltan datos o faltan días anotados', () => {
    const ok = history(T.kcal, T.rate);
    expect(suggestAdjustment(P, T, ok.weights, ok.log, NOW)).toBeNull();
    const short = history(T.kcal, 0, 10);
    expect(suggestAdjustment(P, T, short.weights, short.log, NOW)).toBeNull();
    const gaps = history(T.kcal, 0, 28, 3);
    expect(suggestAdjustment(P, T, gaps.weights, gaps.log, NOW)).toBeNull();
  });
  it('después de ajustar espera dos semanas', () => {
    const { log, weights } = history(T.kcal, 0);
    expect(suggestAdjustment({ ...P, tdee: T.tdee, tdeeAt: shift(NOW, -5) }, T, weights, log, NOW)).toBeNull();
    expect(suggestAdjustment({ ...P, tdee: T.tdee, tdeeAt: shift(NOW, -20) }, T, weights, log, NOW)).not.toBeNull();
  });
  it('nunca baja del mínimo', () => {
    const small: Profile = { ...P, sex: 'f', weight: 50, height: 155, activity: 'sed' }, t = calcTargets(small);
    const { log, weights } = history(t.kcal, 0.3);
    const a = suggestAdjustment(small, t, weights, log, NOW);
    expect(a?.kcal ?? t.kcal).toBeGreaterThanOrEqual(1200);
    expect(calcTargets({ ...P, adj: -2000 }).kcal).toBe(1500);
  });
  it('peso mínimo saludable', () => { expect(minHealthyWeight(170)).toBe(54); });
});

describe('ejercicio', () => {
  it('cuenta solo lo gastado por sobre el reposo', () => { expect(exerciseKcal('walk', 60, 80)).toBe(200); });
  it('no cuenta dos veces el ejercicio habitual', () => {
    expect(exercisePct('sed', false)).toBe(1);
    expect(exercisePct('mod', false)).toBe(0.5);
    expect(exercisePct('sed', true)).toBe(0.5);
  });
});

describe('recetas, comidas propias y fibra', () => {
  it('todas las sugerencias tienen preparación, y no sobra ninguna', () => {
    const names = Object.values(TEMPLATES).flat().map((t) => t.n);
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((n) => !RECIPES[n]?.length)).toEqual([]);
    expect(Object.keys(RECIPES).filter((n) => !names.includes(n))).toEqual([]);
  });
  it('los ingredientes existen y las calorías calzan con la comida', () => {
    for (const m of Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[]) TEMPLATES[m].forEach((t, i) => {
      for (const [id] of t.i) expect(FOODS[id], `${t.n}: ${id}`).toBeTruthy();
      expect(buildMeal(m, i, 2000).sum.k, t.n).toBeGreaterThan(130);
    });
  });
  it('divide una receta en porciones', () => {
    const [e] = portionOf([entryOf(FOODS.arroz, 400)], 4);
    expect(e.g).toBe(100); expect(e.k).toBe(130); expect(e.fi).toBe(0.4);
  });
  it('nombra una comida', () => {
    expect(mealName([entryOf(FOODS.arroz, 100), entryOf(FOODS.pollo, 100), entryOf(FOODS.ensalada, 100)])).toBe('Arroz blanco, pechuga y ensalada mixta');
  });
  it('la fibra solo se informa si se conoce la de casi todo', () => {
    const e = entryOf(FOODS.lentejas, 200), day = (items: DayLog['meals']['cena']): DayLog => ({ ...emptyDay(), meals: { ...emptyDay().meals, cena: items } });
    expect(dayFiber(day([e]))).toBeCloseTo(15.8);
    expect(dayFiber(day([{ id: 'a', fid: 'a', n: 'a', g: 100, k: 900, p: 0, c: 0, f: 0 }, e]))).toBeNull();
    expect(foodOfEntry(e).fi).toBeCloseTo(7.9);
  });
  it('comida según la hora', () => { expect([2, 8, 13, 17, 21].map(mealAt)).toEqual(['cena', 'desayuno', 'almuerzo', 'merienda', 'cena']); });
});

describe('sincronización de los datos nuevos', () => {
  const base: AppState = { profile: P, targets: T, log: {}, weights: [], custom: [], week: null, meals: [{ id: 'm', n: 'Mi almuerzo', items: [] }], measures: [{ d: NOW, waist: 80 }], fast: { h: 16, start: 5 }, supps: [{ id: 's', n: 'Creatina', x: 1, d: NOW }], resetAt: 0, u: 1 };
  it('una versión anterior de la app no borra comidas, medidas ni ayuno', () => {
    const old = { profile: P, targets: T, weights: [], custom: [], week: null, resetAt: 0, u: 9 } as unknown as MainPart;
    const m = mergeRemote(base, old, {});
    expect([m.meals.length, m.measures.length, m.fast?.h, m.supps.length]).toEqual([1, 1, 16, 1]);
  });
  it('gana lo más nuevo, también al apagar el ayuno', () => {
    expect(mergeRemote(base, mainPart({ ...base, fast: null, meals: [], u: 9 }), {})).toMatchObject({ fast: null, meals: [] });
  });
});

describe('suplementos', () => {
  const names = (l: { n: string }[]) => l.map((x) => x.n);
  it('siempre son los mismos tres', () => { expect(names(fixedSupps([]))).toEqual(['Creatina', 'Omega 3', 'Magnesio']); });
  it('conserva la dosis y el id de los que ya estaban, y deja fuera los demás', () => {
    const l = fixedSupps([{ id: 'z', n: 'Zinc', x: 1, d: '2026-12-20' }, { id: 'a', n: 'creatina', dose: '5 g', x: 2, d: '2026-12-20' }]);
    expect(names(l)).toEqual(['Creatina', 'Omega 3', 'Magnesio']);
    expect(l[0]).toEqual({ id: 'a', n: 'Creatina', dose: '5 g', x: 2, d: '' });
    expect(fixedSupps(l)).toBe(l);
  });
});

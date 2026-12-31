import { AVOID_LABELS } from './foods.data';
import { GOALS } from './calc';
import { isLiquid, measure } from './liquids';
import { dayTotals } from './nutrition';
import type { AppState, DayLog } from './types';
import { MEALS, MEAL_LABEL } from './types';

/** Resumen del día para el asistente. Solo lo necesario para responder: sin nombre, correo ni fotos. */
export function coachContext(s: AppState, d: DayLog, credit: number, hour: number): string {
  const p = s.profile!, t = s.targets!, e = dayTotals(d), goal = t.kcal + credit, r = Math.round;
  const left = (target: number, got: number) => { const x = r(target - got); return x >= 0 ? `quedan ${x}` : `se pasó por ${-x}`; };
  return [
    `Hora: ${hour}:00. Objetivo: ${GOALS[p.goal].label.toLowerCase()}. ${p.sex === 'm' ? 'Hombre' : 'Mujer'}, ${p.age} años, ${p.weight} kg, ${p.height} cm.`,
    `Dieta: ${p.diet === 'veg' ? 'vegetariana' : 'come de todo'}. Evita: ${p.avoid.length ? p.avoid.map((a) => AVOID_LABELS[a].toLowerCase()).join(', ') : 'nada'}.`,
    `Calorías: meta ${goal}, comió ${r(e.k)}, ${left(goal, e.k)}.`,
    `Proteína: meta ${t.prot} g, ${left(t.prot, e.p)} g. Carbohidratos: meta ${t.carb} g, ${left(t.carb, e.c)} g. Grasas: meta ${t.fat} g, ${left(t.fat, e.f)} g.`,
    'Los «quedan» ya descuentan todo lo que aparece abajo.',
    ...MEALS.map((m) => `${MEAL_LABEL[m]}: ${d.meals[m].slice(0, 12).map((x) => `${x.n.slice(0, 50)} ${measure(r(x.g), isLiquid(x))} (${r(x.k)} kcal)`).join('; ') || 'nada anotado'}`),
  ].join('\n').slice(0, 4000);
}

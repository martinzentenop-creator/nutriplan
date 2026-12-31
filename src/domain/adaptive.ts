import { calcTargets, goalFactor } from './calc';
import { parseD, shift } from './dates';
import { dayTotals } from './nutrition';
import type { DayLog, Profile, Targets, WeightEntry } from './types';

export interface Adjustment {
  /** Gasto diario medido (kcal) */
  tdee: number;
  /** Meta que resultaría */
  kcal: number;
  /** Lo que comiste en promedio */
  intake: number;
  /** kg por semana según la tendencia de tu peso */
  rate: number;
}

const WINDOW = 28, MIN_SPAN = 14, MIN_WEIGHTS = 4, MIN_COVERAGE = 0.7, MIN_CHANGE = 60, MAX_STEP = 250;
const dayNum = (ds: string) => Math.round(parseD(ds).getTime() / 864e5);

/** Pendiente (kg por día) de la recta que mejor sigue los pesos: suaviza las variaciones diarias de agua. */
export function weightSlope(ws: WeightEntry[]): number {
  const xs = ws.map((w) => dayNum(w.d)), mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ws.reduce((a, w) => a + w.w, 0) / ws.length;
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return den ? xs.reduce((a, x, i) => a + (x - mx) * (ws[i].w - my), 0) / den : 0;
}

/**
 * Compara lo que comiste con lo que cambió tu peso en las últimas 4 semanas y calcula cuánto gastas de verdad.
 * Devuelve null si faltan datos (2 semanas, 4 pesos y comidas casi todos los días) o si tu meta ya está bien.
 */
export function suggestAdjustment(p: Profile, t: Targets, weights: WeightEntry[], log: Record<string, DayLog>, now: string): Adjustment | null {
  // Tras un ajuste se esperan dos semanas: antes, el peso todavía no muestra su efecto.
  if (p.tdeeAt && p.tdeeAt > shift(now, -MIN_SPAN)) return null;
  const from = shift(now, -WINDOW);
  const ws = weights.filter((w) => w.d >= from && w.d <= now).sort((a, b) => (a.d < b.d ? -1 : 1));
  if (ws.length < MIN_WEIGHTS) return null;
  const span = dayNum(ws[ws.length - 1].d) - dayNum(ws[0].d);
  if (span < MIN_SPAN) return null;
  // Solo días completos: un día con la mitad de las comidas anotadas haría creer que gastas menos.
  const eaten: number[] = [];
  for (let d = ws[0].d; d < ws[ws.length - 1].d; d = shift(d, 1)) { const k = dayTotals(log[d]).k; if (k >= t.kcal * 0.6) eaten.push(k); }
  if (eaten.length < span * MIN_COVERAGE) return null;
  const intake = eaten.reduce((a, b) => a + b, 0) / eaten.length, slope = weightSlope(ws);
  if (Math.abs(slope * 7) > 1.5) return null; // cambio demasiado rápido para ser grasa o músculo
  // Un paso acotado: si hace falta más, se vuelve a proponer con nuevos datos.
  const step = MAX_STEP / goalFactor(p);
  const tdee = Math.round(Math.min(t.tdee + step, Math.max(t.tdee - step, intake - slope * 7700)));
  const next = calcTargets({ ...p, tdee, adj: undefined });
  if (Math.abs(next.kcal - t.kcal) < MIN_CHANGE) return null;
  return { tdee, kcal: next.kcal, intake: Math.round(intake), rate: slope * 7 };
}

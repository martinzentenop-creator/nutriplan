import type { AppState, DayLog } from './types';

/** Parte "principal" del estado (todo menos los registros diarios). */
export type MainPart = Pick<AppState, 'profile' | 'targets' | 'weights' | 'custom' | 'week' | 'meals' | 'measures' | 'fast' | 'supps' | 'resetAt' | 'u'>;

export const mainPart = (s: AppState): MainPart => ({
  profile: s.profile, targets: s.targets, weights: s.weights, custom: s.custom, week: s.week, meals: s.meals, measures: s.measures, fast: s.fast, supps: s.supps, resetAt: s.resetAt, u: s.u,
});

/**
 * Fusiona el estado remoto en el local. Gana el cambio más reciente (`u`).
 * Los días anteriores a `resetAt` se descartan (borrado de datos).
 */
export function mergeRemote(local: AppState, remoteMain: MainPart | null, remoteDays: Record<string, DayLog>): AppState {
  let next: AppState = { ...local, log: { ...local.log } };
  if (remoteMain && (remoteMain.profile || remoteMain.resetAt) && (remoteMain.u ?? 0) > (local.u ?? 0)) {
    next = {
      ...next, ...remoteMain, week: remoteMain.week ?? null, weights: remoteMain.weights ?? [], custom: remoteMain.custom ?? [],
      // Un teléfono con una versión anterior no envía estos datos: en ese caso se conservan los de este.
      meals: remoteMain.meals ?? local.meals ?? [], measures: remoteMain.measures ?? local.measures ?? [], fast: remoteMain.fast === undefined ? local.fast ?? null : remoteMain.fast,
      supps: remoteMain.supps ?? local.supps ?? [],
    };
  }
  const cut = next.resetAt ?? 0;
  for (const [ds, d] of Object.entries(remoteDays)) {
    if ((d.u ?? 0) < cut) continue;
    const l = next.log[ds];
    if (!l || (d.u ?? 0) > (l.u ?? 0)) next.log[ds] = d;
  }
  if (cut) for (const ds of Object.keys(next.log)) if ((next.log[ds].u ?? 0) < cut) delete next.log[ds];
  return next;
}

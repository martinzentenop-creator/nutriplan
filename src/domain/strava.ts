/** Actividad de Strava ya resumida por la función de servidor. `k` es null si Strava no informó calorías. */
export interface StravaAct { id: string; n: string; sp: string; k: number | null; min: number; km: number; d: string }
export type StravaPct = 0 | 50 | 100;
export interface StravaState { on: boolean; pct: StravaPct; days: Record<string, StravaAct[]>; at: number }

export const EMPTY_STRAVA: StravaState = { on: false, pct: 50, days: {}, at: 0 };

export const SPORT_LABEL: Record<string, string> = {
  Run: 'Carrera', TrailRun: 'Trail', Walk: 'Caminata', Hike: 'Senderismo', Ride: 'Bicicleta', VirtualRide: 'Bici virtual',
  MountainBikeRide: 'Mountain bike', Swim: 'Natación', WeightTraining: 'Pesas', Workout: 'Entrenamiento', Yoga: 'Yoga',
  Crossfit: 'CrossFit', Elliptical: 'Elíptica', Rowing: 'Remo', HighIntensityIntervalTraining: 'HIIT', Soccer: 'Fútbol',
};
export const sportLabel = (sp: string) => SPORT_LABEL[sp] ?? (sp.replace(/([a-z])([A-Z])/g, '$1 $2') || 'Actividad');

export const actsOf = (s: StravaState, date: string): StravaAct[] => s.days[date] ?? [];
/** Calorías quemadas del día según Strava. Las actividades sin calorías informadas no suman (no se inventa). */
export const burnedOn = (s: StravaState, date: string) => actsOf(s, date).reduce((a, x) => a + (x.k ?? 0), 0);
/** Calorías que se suman a la meta del día: lo quemado × el porcentaje elegido. 0 si Strava no está conectado. */
export const creditOn = (s: StravaState, date: string) => (s.on ? Math.round((burnedOn(s, date) * s.pct) / 100) : 0);

/** Fechas YYYY-MM-DD que faltan por consultar. Hoy se vuelve a pedir si pasaron más de `maxAgeMs`. */
export function needsFetch(s: StravaState, date: string, todayStr: string, now: number, maxAgeMs = 600_000): boolean {
  if (!s.on) return false;
  return date === todayStr ? now - s.at > maxAgeMs : !(date in s.days);
}

/** Convierte la respuesta de la función en un mapa por día, con arreglo vacío en los días del rango sin actividades. */
export function groupByDay(acts: StravaAct[], from: string, to: string, dates: string[]): Record<string, StravaAct[]> {
  const out: Record<string, StravaAct[]> = {};
  for (const d of dates) out[d] = [];
  for (const a of acts) if (a.d >= from && a.d <= to && out[a.d]) out[a.d].push(a);
  return out;
}

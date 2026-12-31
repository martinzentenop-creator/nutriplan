// Decide qué recordatorios tocan ahora. Lógica pura, sin dependencias: la usan la función de servidor, la app y las pruebas.

export type MealTime = 'desayuno' | 'almuerzo' | 'cena';
/** Hora local «HH:MM» de cada comida, o null si ese aviso está apagado. */
export type Prefs = Record<MealTime, string | null> & { water: boolean; weight: boolean; fast: boolean };

export const DEFAULT_PREFS: Prefs = { desayuno: '09:00', almuerzo: '13:30', cena: '20:30', water: false, weight: true, fast: true };
export const MEAL_TIMES: MealTime[] = ['desayuno', 'almuerzo', 'cena'];

/** Lo que se sabe de la persona, tal como la app lo sincroniza. Puede faltar cualquier parte. */
export interface Known {
  day?: { meals?: Partial<Record<string, unknown[]>>; water?: number } | null;
  main?: { targets?: { water?: number } | null; weights?: { d: string }[]; fast?: { h: number; start: number | null } | null } | null;
}
export interface Notice { key: string; stamp: string; title: string; body: string; path: string }

/** Si el servicio se atrasa, el aviso igual sale hasta este rato después; más tarde ya no sirve. */
const WINDOW = 30;
const HOUR = 3_600_000;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TEXT: Record<MealTime, [string, string]> = {
  desayuno: ['¿Ya tomaste desayuno?', 'Anótalo en unos segundos.'],
  almuerzo: ['¿Qué almorzaste?', 'Anótalo ahora, que después se olvida.'],
  cena: ['¿Qué cenaste?', 'Anótalo y cierra tu día.'],
};
/** Hora y parte de la meta de agua que ya debería ir tomada. */
const WATER: [number, number][] = [[11, 0.25], [16, 0.55], [19, 0.75]];

/** Fecha, minuto del día y día de la semana (0 = domingo) en la zona horaria dada. */
export function localTime(now: number, tz: string): { day: string; min: number; wd: number } {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now)) p[x.type] = x.value;
  const day = `${p.year}-${p.month}-${p.day}`;
  return { day, min: +p.hour * 60 + +p.minute, wd: new Date(`${day}T00:00:00Z`).getUTCDay() };
}

export function dueNotices(prefs: Partial<Prefs>, sent: Record<string, string>, tz: string, now: number, known: Known): Notice[] {
  const { day, min, wd } = localTime(now, tz), out: Notice[] = [];
  const at = (m: number) => min >= m && min < m + WINDOW;
  const push = (n: Notice) => { if (sent[n.key] !== n.stamp) out.push(n); };

  const fast = known.main?.fast, end = fast?.start ? fast.start + fast.h * HOUR : 0;
  for (const m of MEAL_TIMES) {
    const t = prefs[m];
    // No se pregunta por una comida ya anotada ni en pleno ayuno.
    if (typeof t !== 'string' || !TIME.test(t) || !at(+t.slice(0, 2) * 60 + +t.slice(3)) || known.day?.meals?.[m]?.length || now < end) continue;
    push({ key: m, stamp: day, title: TEXT[m][0], body: TEXT[m][1], path: `add-food?meal=${m}&date=${day}` });
  }
  const goal = known.main?.targets?.water ?? 0, glasses = known.day?.water ?? 0;
  if (prefs.water && goal) {
    for (const [h, part] of WATER) if (at(h * 60) && glasses < goal * part) push({ key: 'water', stamp: `${day}-${h}`, title: 'Un vaso de agua', body: `Llevas ${glasses} de ${goal} vasos hoy.`, path: '' });
  }
  // Los lunes en la mañana, si no te has pesado desde el lunes anterior.
  if (prefs.weight && wd === 1 && at(8 * 60)) {
    const week = new Date(Date.parse(`${day}T00:00:00Z`) - 6 * 24 * HOUR).toISOString().slice(0, 10);
    if (!known.main?.weights?.some((w) => w.d >= week)) push({ key: 'weight', stamp: day, title: 'Peso de la semana', body: 'Pésate antes del desayuno y anótalo.', path: 'progress' });
  }
  if (prefs.fast && end && now >= end && now < end + WINDOW * 60_000) push({ key: 'fast', stamp: String(fast!.start), title: 'Ayuno cumplido', body: `Completaste ${fast!.h} horas.`, path: '' });
  return out;
}

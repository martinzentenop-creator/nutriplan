/** Nutrientes que se detallan además de calorías, proteína, carbohidratos, grasas y fibra. */
export type MicroKey =
  | 'su' | 'sf' | 'mf' | 'pf' | 'tf' | 'o3' | 'ch'
  | 'va' | 'vc' | 'vd' | 've' | 'vk' | 'b1' | 'b2' | 'b3' | 'b5' | 'b6' | 'b7' | 'b9' | 'b12'
  | 'ca' | 'fe' | 'mg' | 'ph' | 'kk' | 'na' | 'zn' | 'cu' | 'mn' | 'se' | 'io';
export type Micros = Partial<Record<MicroKey, number>>;
type Unit = 'g' | 'mg' | 'µg';
/** `dv` = valor diario de referencia para un adulto (etiquetado nutricional de la FDA). */
export interface MicroInfo { n: string; u: Unit; dv?: number }

export const FIBER: MicroInfo = { n: 'Fibra', u: 'g', dv: 28 };
export const MICROS: Record<MicroKey, MicroInfo> = {
  su: { n: 'Azúcares', u: 'g' }, sf: { n: 'Grasa saturada', u: 'g', dv: 20 }, mf: { n: 'Grasa monoinsaturada', u: 'g' }, pf: { n: 'Grasa poliinsaturada', u: 'g' },
  tf: { n: 'Grasa trans', u: 'g' }, o3: { n: 'Omega 3', u: 'g' }, ch: { n: 'Colesterol', u: 'mg', dv: 300 },
  va: { n: 'Vitamina A', u: 'µg', dv: 900 }, vc: { n: 'Vitamina C', u: 'mg', dv: 90 }, vd: { n: 'Vitamina D', u: 'µg', dv: 20 }, ve: { n: 'Vitamina E', u: 'mg', dv: 15 }, vk: { n: 'Vitamina K', u: 'µg', dv: 120 },
  b1: { n: 'B1 (tiamina)', u: 'mg', dv: 1.2 }, b2: { n: 'B2 (riboflavina)', u: 'mg', dv: 1.3 }, b3: { n: 'B3 (niacina)', u: 'mg', dv: 16 }, b5: { n: 'B5 (ácido pantoténico)', u: 'mg', dv: 5 },
  b6: { n: 'B6', u: 'mg', dv: 1.7 }, b7: { n: 'B7 (biotina)', u: 'µg', dv: 30 }, b9: { n: 'B9 (folato)', u: 'µg', dv: 400 }, b12: { n: 'B12', u: 'µg', dv: 2.4 },
  ca: { n: 'Calcio', u: 'mg', dv: 1300 }, fe: { n: 'Hierro', u: 'mg', dv: 18 }, mg: { n: 'Magnesio', u: 'mg', dv: 420 }, ph: { n: 'Fósforo', u: 'mg', dv: 1250 }, kk: { n: 'Potasio', u: 'mg', dv: 4700 }, na: { n: 'Sodio', u: 'mg', dv: 2300 },
  zn: { n: 'Zinc', u: 'mg', dv: 11 }, cu: { n: 'Cobre', u: 'mg', dv: 0.9 }, mn: { n: 'Manganeso', u: 'mg', dv: 2.3 }, se: { n: 'Selenio', u: 'µg', dv: 55 }, io: { n: 'Yodo', u: 'µg', dv: 150 },
};
export const MICRO_GROUPS: [string, MicroKey[]][] = [
  ['Carbohidratos y grasas', ['su', 'sf', 'mf', 'pf', 'tf', 'o3', 'ch']],
  ['Vitaminas', ['va', 'vc', 'vd', 've', 'vk', 'b1', 'b2', 'b3', 'b5', 'b6', 'b7', 'b9', 'b12']],
  ['Minerales', ['na', 'kk', 'ca', 'fe', 'mg', 'ph', 'zn', 'cu', 'mn', 'se', 'io']],
];
const KEYS = Object.keys(MICROS) as MicroKey[];

/** Tres cifras significativas: un decimal fijo borraría las cantidades muy chicas, como el cobre. */
const sig = (x: number) => Number(x.toPrecision(3));
export const scaleMicros = (m: Micros, by: number): Micros => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, sig(v * by)]));

export function sumMicros(all: Micros[]): Micros {
  const t: Micros = {};
  for (const m of all) for (const k of KEYS) if (m[k] != null) t[k] = (t[k] ?? 0) + m[k];
  return scaleMicros(t, 1);
}

/** Limpia lo que estimó la IA y lo hace calzar con los macros: los azúcares no superan a los carbohidratos y los tipos de grasa suman el total. */
export function cleanMicros(raw: unknown, c: number, f: number): Micros {
  const o = (raw ?? {}) as Record<string, unknown>, m: Micros = {};
  for (const k of KEYS) {
    const v = o[k], { dv } = MICROS[k];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= (dv ? dv * 100 : 1000)) m[k] = sig(v);
  }
  if (m.su != null) m.su = Math.min(m.su, c);
  const fats = (m.sf ?? 0) + (m.mf ?? 0) + (m.pf ?? 0) + (m.tf ?? 0);
  // Los tipos de grasa son cerca del 95 % del total; con poca grasa no se ajusta, porque el resto pesa más.
  const to = fats > f ? f : f >= 5 && fats > 0 && fats < 0.85 * f ? 0.95 * f : 0;
  if (to) for (const k of ['sf', 'mf', 'pf', 'tf'] as const) if (m[k] != null) m[k] = sig((m[k] * to) / fats);
  if (m.o3 != null) m.o3 = Math.min(m.o3, m.pf ?? f);
  return m;
}

export const microAmount = (v: number, u: Unit): string => `${v.toLocaleString('es', { maximumFractionDigits: v >= 10 ? 0 : v >= 1 ? 1 : 2 })} ${u}`;
export const microPct = (v: number, dv?: number): string => (dv ? `${Math.round((v / dv) * 100)} %` : '');

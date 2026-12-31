import type { ActivityLevel, Goal, Pace, Profile, Targets } from './types';

export const ACTIVITY: Record<ActivityLevel, { label: string; desc: string; factor: number }> = {
  sed: { label: 'Sedentario', desc: 'Trabajo de escritorio, casi sin ejercicio', factor: 1.2 },
  light: { label: 'Ligero', desc: 'Ejercicio 1–3 días por semana', factor: 1.375 },
  mod: { label: 'Moderado', desc: 'Ejercicio 3–5 días por semana', factor: 1.55 },
  high: { label: 'Alto', desc: 'Ejercicio 6–7 días por semana', factor: 1.725 },
  ath: { label: 'Muy alto', desc: 'Entrenamiento intenso o trabajo físico pesado', factor: 1.9 },
};

export const GOALS: Record<Goal, { label: string; desc: string; emoji: string }> = {
  lose: { label: 'Bajar de peso', desc: 'Déficit calórico con proteína alta para conservar músculo', emoji: '🔥' },
  maintain: { label: 'Mantener mi peso', desc: 'Comer en equilibrio y mejorar hábitos', emoji: '⚖️' },
  gain: { label: 'Ganar músculo', desc: 'Superávit moderado con proteína alta', emoji: '💪' },
};

/** Tamaño de un vaso de agua. */
export const GLASS_ML = 200;
export const glassesFor = (weightKg: number) => Math.ceil((35 * weightKg) / GLASS_ML);

export const PACE_LABEL: Record<Pace, string> = { soft: 'Suave', mod: 'Moderado', fast: 'Rápido' };

const LOSE_FACTOR: Record<Pace, number> = { soft: 0.9, mod: 0.8, fast: 0.75 };
const GAIN_FACTOR: Record<Pace, number> = { soft: 1.05, mod: 1.1, fast: 1.15 };
const PROTEIN_PER_KG: Record<Goal, number> = { lose: 2.0, maintain: 1.6, gain: 1.8 };

/** Recalcula los objetivos guardados con las reglas vigentes (p. ej. tamaño del vaso de agua). */
export function refreshTargets<T extends { profile: Profile | null; targets: Targets | null }>(s: T): T {
  return s.profile && s.targets ? { ...s, targets: { ...s.targets, water: glassesFor(s.profile.weight) } } : s;
}

/** Déficit o superávit según el objetivo y el ritmo. */
export const goalFactor = (p: Pick<Profile, 'goal' | 'pace'>) => (p.goal === 'lose' ? LOSE_FACTOR[p.pace] : p.goal === 'gain' ? GAIN_FACTOR[p.pace] : 1);

/** Mínimo de calorías al día que propone la app. */
export const floorFor = (sex: Profile['sex']) => (sex === 'm' ? 1500 : 1200);

/** Peso más bajo considerado saludable para una estatura (IMC 18,5). */
export const minHealthyWeight = (heightCm: number) => Math.ceil(18.5 * (heightCm / 100) ** 2);

/** Calorías y macros diarios (Mifflin-St Jeor × actividad, ajustado por objetivo). */
export function calcTargets(p: Pick<Profile, 'sex' | 'age' | 'height' | 'weight' | 'activity' | 'goal' | 'pace' | 'tdee' | 'adj'>): Targets {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const tdee = p.tdee ?? bmr * ACTIVITY[p.activity].factor;
  let kcal = tdee * goalFactor(p) + (p.adj ?? 0);
  let floored = false;
  const floor = floorFor(p.sex);
  if ((p.goal === 'lose' || p.adj || p.tdee) && kcal < floor) {
    kcal = floor;
    floored = true;
  }
  kcal = Math.round(kcal / 10) * 10;
  let prot = Math.round(PROTEIN_PER_KG[p.goal] * p.weight);
  const fat = Math.max(Math.round(0.6 * p.weight), Math.round((kcal * 0.27) / 9));
  let carb = Math.round((kcal - prot * 4 - fat * 9) / 4);
  if (carb < 90) {
    prot = Math.round(1.6 * p.weight);
    carb = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  }
  return {
    kcal,
    prot,
    carb,
    fat,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    rate: ((kcal - tdee) * 7) / 7700,
    floored,
    water: glassesFor(p.weight),
  };
}

/** Semanas estimadas para llegar al peso objetivo, o null si no aplica. */
export function weeksToTarget(p: Pick<Profile, 'goal' | 'weight' | 'target'>, t: Targets): number | null {
  if (p.target == null || p.goal === 'maintain') return null;
  const diff = p.target - p.weight;
  if ((p.goal === 'lose' && diff >= 0) || (p.goal === 'gain' && diff <= 0)) return null;
  const rate = Math.abs(t.rate);
  if (rate < 0.05) return null;
  return Math.ceil(Math.abs(diff) / rate);
}

export function validateBasics(a: { age: number; height: number; weight: number }): string | null {
  if (!(a.age >= 14 && a.age <= 90)) return 'Ingresa una edad entre 14 y 90 años.';
  if (!(a.height >= 120 && a.height <= 230)) return 'Ingresa una estatura entre 120 y 230 cm.';
  if (!(a.weight >= 35 && a.weight <= 250)) return 'Ingresa un peso entre 35 y 250 kg.';
  return null;
}

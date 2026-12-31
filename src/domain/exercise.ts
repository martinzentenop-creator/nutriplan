import type { ActivityLevel, DayLog, Exercise } from './types';

/** Actividades para anotar a mano: [clave, nombre, MET]. MET = cuántas veces el gasto en reposo (Compendio de actividades físicas). */
export const EXERCISES: [string, string, number][] = [
  ['walk', 'Caminar', 3.5], ['run', 'Correr', 9], ['weights', 'Pesas', 5], ['bike', 'Bicicleta', 7], ['hiit', 'Funcional / HIIT', 8],
  ['football', 'Fútbol', 7], ['swim', 'Nadar', 6], ['dance', 'Bailar', 5], ['yoga', 'Yoga / pilates', 2.8], ['elliptical', 'Elíptica', 5],
  ['hike', 'Trekking', 6], ['tennis', 'Tenis / pádel', 7], ['basket', 'Básquetbol', 6.5], ['home', 'Aseo de la casa', 3.3],
];
export const exerciseName = (t: string) => EXERCISES.find(([k]) => k === t)?.[1] ?? 'Ejercicio';

/** Calorías gastadas por sobre el reposo: el reposo ya está incluido en tu meta. */
export const exerciseKcal = (t: string, min: number, weightKg: number) =>
  Math.round((((EXERCISES.find(([k]) => k === t)?.[2] ?? 4) - 1) * weightKg * min) / 60);

/**
 * Parte de lo gastado que se suma a la meta. Quien eligió un nivel de actividad mayor que «Sedentario», o tiene su gasto
 * ya medido, tiene el ejercicio habitual contado en la meta: se suma solo la mitad para no contarlo dos veces.
 */
export const exercisePct = (activity: ActivityLevel, measured: boolean) => (activity === 'sed' && !measured ? 1 : 0.5);
export const exerciseBurned = (d: Pick<DayLog, 'ex'>) => (d.ex ?? []).reduce((a: number, x: Exercise) => a + x.k, 0);

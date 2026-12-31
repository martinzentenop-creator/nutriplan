export type Goal = 'lose' | 'maintain' | 'gain';
export type Sex = 'f' | 'm';
export type ActivityLevel = 'sed' | 'light' | 'mod' | 'high' | 'ath';
export type Pace = 'soft' | 'mod' | 'fast';
export type Diet = 'omni' | 'veg';
export type Avoid = 'lactosa' | 'gluten' | 'huevo' | 'frutos' | 'pescado' | 'soya';
export type MealKey = 'desayuno' | 'almuerzo' | 'merienda' | 'cena';

export interface Profile {
  name: string;
  goal: Goal;
  sex: Sex;
  age: number;
  height: number; // cm
  weight: number; // kg
  activity: ActivityLevel;
  pace: Pace;
  target: number | null; // kg
  diet: Diet;
  avoid: Avoid[];
}

export interface Targets {
  kcal: number;
  prot: number;
  carb: number;
  fat: number;
  bmr: number;
  tdee: number;
  /** kg por semana estimados (negativo = bajar) */
  rate: number;
  floored: boolean;
  /** vasos de agua (ver GLASS_ML en calc.ts) */
  water: number;
}

/** Valores por 100 g. `u` = [singular, plural, gramos por porción] */
export interface Food {
  id: string;
  n: string;
  k: number;
  p: number;
  c: number;
  f: number;
  u?: [string, string, number];
  /** Origen externo: Open Food Facts o alimento creado a mano */
  source?: 'off' | 'custom' | 'ref';
  /** Alérgenos declarados (productos de supermercado) */
  tags?: Avoid[];
  /** Miniatura del producto (productos de supermercado) */
  img?: string;
}

export interface Entry {
  id: string;
  fid: string;
  n: string;
  g: number;
  k: number;
  p: number;
  c: number;
  f: number;
  ai?: 1;
  /** Foto que tomaste de esta comida (enlace privado) */
  img?: string;
}

export interface DayLog {
  meals: Record<MealKey, Entry[]>;
  water: number;
  /** timestamp de última modificación (para sincronizar) */
  u: number;
}

export interface WeekPlan {
  start: string;
  diet: Diet;
  av: string;
  days: Record<MealKey, number | null>[];
  checked: Record<string, boolean>;
}

export interface WeightEntry { d: string; w: number }

export interface AppState {
  profile: Profile | null;
  targets: Targets | null;
  log: Record<string, DayLog>;
  weights: WeightEntry[];
  custom: Food[];
  week: WeekPlan | null;
  resetAt: number;
  u: number;
}

export const MEALS: MealKey[] = ['desayuno', 'almuerzo', 'merienda', 'cena'];
export const MEAL_LABEL: Record<MealKey, string> = {
  desayuno: 'Desayuno',
  almuerzo: 'Almuerzo',
  merienda: 'Snack',
  cena: 'Cena',
};

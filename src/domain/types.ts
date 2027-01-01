import type { Micros } from './micros';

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
  /** Gasto diario medido con tu peso y lo que comes (kcal). Reemplaza al estimado por fórmula. */
  tdee?: number;
  /** Día en que se ajustó la meta con el gasto medido */
  tdeeAt?: string;
  /** Ajuste manual de la meta (kcal, positivo o negativo) */
  adj?: number;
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

/** Valores por 100 g, o por 100 ml si es líquido. `u` = [singular, plural, g o ml por porción] */
export interface Food {
  id: string;
  n: string;
  k: number;
  p: number;
  c: number;
  f: number;
  /** Fibra; ausente si no se conoce */
  fi?: number;
  /** Azúcares, tipos de grasa, vitaminas y minerales; solo en platos estimados desde una foto */
  mi?: Micros;
  u?: [string, string, number];
  /** Se sabe si es líquido (true) o no (false); si falta, se decide por el nombre (ver liquids.ts) */
  ml?: boolean;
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
  /** Gramos, o ml si es líquido */
  g: number;
  k: number;
  p: number;
  c: number;
  f: number;
  /** Fibra (g); ausente si no se conoce */
  fi?: number;
  /** Azúcares, tipos de grasa, vitaminas y minerales; solo en platos estimados desde una foto */
  mi?: Micros;
  ai?: 1;
  /** Igual que en Food */
  ml?: boolean;
  /** Foto que tomaste de esta comida (enlace privado) */
  img?: string;
}

/** Ejercicio anotado a mano. `k` = kcal gastadas por sobre estar en reposo. */
export interface Exercise { id: string; t: string; min: number; k: number }

export interface DayLog {
  meals: Record<MealKey, Entry[]>;
  water: number;
  ex?: Exercise[];
  /** Tomas de cada suplemento ese día (id → cuántas) */
  sup?: Record<string, number>;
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

/** Medidas corporales en cm */
export type MeasureKey = 'waist' | 'hip' | 'arm';
export type MeasureEntry = { d: string } & Partial<Record<MeasureKey, number>>;

/** Comida o receta propia: una porción lista para agregar */
export interface SavedMeal { id: string; n: string; items: Entry[] }

/** Ayuno: horas elegidas y, si hay uno en curso, cuándo empezó (ms) */
export interface Fast { h: number; start: number | null }

/** Suplemento de la lista diaria. `x` = tomas al día; `d` = desde cuándo está en la lista. */
export interface Supplement { id: string; n: string; dose?: string; x: number; d: string }

export interface AppState {
  profile: Profile | null;
  targets: Targets | null;
  log: Record<string, DayLog>;
  weights: WeightEntry[];
  custom: Food[];
  week: WeekPlan | null;
  meals: SavedMeal[];
  measures: MeasureEntry[];
  fast: Fast | null;
  supps: Supplement[];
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

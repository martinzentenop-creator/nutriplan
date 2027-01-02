import { isLiquid, liquidName, measure } from '@/domain/liquids';
import { cleanMicros, sumMicros, type Micros } from '@/domain/micros';
import { r1 } from '@/domain/nutrition';
import type { MealKey } from '@/domain/types';
import { supabase } from './supabase';

/** La función de servidor exige sesión iniciada: se distingue ese caso (401) para pedirle a la persona que entre. */
export const NEEDS_LOGIN = 'needs-login';
/** El servidor responde 503 mientras no tenga una clave de Claude válida (secreto ANTHROPIC_API_KEY). */
export const NOT_CONFIGURED = 'ai-not-configured';
/** 429: se alcanzó el límite diario de usos. 402: la clave de Claude se quedó sin saldo. */
export const DAILY_LIMIT = 'ai-limit';
export const NO_CREDIT = 'ai-no-credit';
/** Supabase también responde 402, a todo, cuando la cuenta pasa el límite de su plan. */
export const SERVER_PAUSED = 'server-paused';
export const SERVER_PAUSED_TEXT = 'El servidor está en pausa por límite de uso. Lo que anotes queda guardado en este teléfono.';
export const asAiError = async (e: unknown): Promise<Error> => {
  const res = (e as { context?: Response })?.context, status = res?.status;
  if (status === 402 && /restricted/.test(await res!.text().catch(() => ''))) return new Error(SERVER_PAUSED);
  const code = status === 401 ? NEEDS_LOGIN : status === 503 ? NOT_CONFIGURED : status === 429 ? DAILY_LIMIT : status === 402 ? NO_CREDIT : null;
  return code ? new Error(code) : (e as Error);
};
/** Mensaje para la persona según el fallo; `fallback` cubre los errores de red u otros. */
export const aiErrorText = (e: unknown, fallback: string): string => {
  const m = e instanceof Error ? e.message : '';
  if (m === NEEDS_LOGIN) return 'Inicia sesión en Perfil para usar la IA.';
  if (m === NOT_CONFIGURED) return 'La IA no está disponible por ahora. Busca el alimento por su nombre.';
  if (m === DAILY_LIMIT) return 'Llegaste al límite de la IA por hoy. Mañana se renueva; mientras tanto, busca el alimento por su nombre.';
  if (m === NO_CREDIT) return 'La cuenta de Claude se quedó sin saldo. Cárgale crédito en la consola de Claude.';
  if (m === SERVER_PAUSED) return SERVER_PAUSED_TEXT;
  return fallback;
};

/** `g` son ml cuando `ml` es true (líquidos). */
export interface AiItem { n: string; ml: boolean; g: number; k: number; p: number; c: number; f: number; fi?: number }
/** Un plato entero: los valores son la suma de todo lo que trae (`parts`). */
export interface Plate extends AiItem { mi: Micros; parts: string[] }

/** Estima alimentos y macros a partir de un texto, usando la Edge Function `estimate-meal` (la clave de la API vive solo en el servidor). */
export async function estimateMeal(text: string): Promise<AiItem[]> {
  if (!supabase) throw new Error('La IA requiere conectar Supabase.');
  const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { text } });
  if (error) throw await asAiError(error);
  return sanitize((data as { items?: unknown })?.items);
}

/** Estima el plato de una foto (JPEG en base64), con una nota opcional. null si no se ve comida. */
export async function estimatePhoto(base64: string, note?: string): Promise<Plate | null> {
  if (!supabase) throw new Error('La IA requiere conectar Supabase.');
  const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { mode: 'plate', image: base64, mime: 'image/jpeg', text: note?.trim() || undefined } });
  if (error) throw await asAiError(error);
  return parsePlate(data);
}

/** Valores por 100 g (o 100 ml) leídos de la foto de una etiqueta; null si no se lee una tabla nutricional. */
export async function readLabel(base64: string): Promise<{ n: string; ml: boolean; k: number; p: number; c: number; f: number; fi: number } | null> {
  if (!supabase) throw new Error('La IA requiere conectar Supabase.');
  const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { mode: 'label', image: base64, mime: 'image/jpeg' } });
  if (error) throw await asAiError(error);
  return parseLabel(data);
}

/** Junta en un solo plato los alimentos que reconoció la IA. */
export function parsePlate(raw: unknown): Plate | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const items = (Array.isArray(o.items) ? o.items.slice(0, 12) : []).flatMap((x) => sanitize([x]).map((it) => ({ ...it, mi: cleanMicros((x as { mi?: unknown }).mi, it.c, it.f) })));
  if (!items.length) return null;
  const sum = (k: 'g' | 'k' | 'p' | 'c' | 'f') => r1(items.reduce((a, x) => a + x[k], 0));
  const parts = items.map((x) => x.n);
  return {
    n: String(o.n ?? '').trim().slice(0, 60) || parts.join(', ').slice(0, 60), ml: items.every((x) => x.ml), g: sum('g'), k: sum('k'), p: sum('p'), c: sum('c'), f: sum('f'),
    ...(items.every((x) => x.fi != null) ? { fi: r1(items.reduce((a, x) => a + x.fi!, 0)) } : {}), mi: sumMicros(items.map((x) => x.mi)), parts,
  };
}

export function parseLabel(raw: unknown) {
  const o = (raw ?? {}) as Record<string, unknown>;
  const [k, p, c, f, fi] = [o.k, o.p, o.c, o.f, o.fi].map((x) => Math.round(Number(x) * 10) / 10);
  if (o.ok !== true || ![k, p, c, f, fi].every((x) => Number.isFinite(x) && x >= 0) || k > 900 || p + c + f > 105) return null;
  const n = String(o.n ?? '').trim().slice(0, 50);
  return { n, ml: o.ml === true || liquidName(n), k, p, c, f, fi };
}

export interface ChatTurn { role: 'user' | 'assistant'; text: string; items?: AiItem[]; /** Registros creados si la persona agregó la propuesta */ added?: { meal: MealKey; ids: string[] } }

/** La conversación dura mientras la app esté abierta y la misma cuenta siga dentro; no se guarda en ningún lado. */
let chat: ChatTurn[] = [];
export const getChat = () => chat;
export const setChat = (x: ChatTurn[]) => { chat = x; };
supabase?.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') chat = []; });

/** Pregunta al asistente. Se envían las últimas vueltas de la conversación y un resumen del día (sin nombre ni correo). */
export async function askCoach(turns: ChatTurn[], context: string): Promise<{ reply: string; items: AiItem[] }> {
  if (!supabase) throw new Error('La IA requiere conectar Supabase.');
  const messages = turns.slice(-7).map(({ role, text, items, added }) => ({ role, text: items?.length ? `${text}\n(Propuse: ${items.map((i) => `${i.n} ${measure(Math.round(i.g), isLiquid(i))}`).join(', ')}.${added ? ' La persona ya la agregó a su día: los «quedan» de los datos de hoy YA la descuentan, así que responde con esos números tal cual.' : ' No la ha agregado.'})`.slice(0, 2500) : text }));
  const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { mode: 'coach', messages, context } });
  if (error) throw await asAiError(error);
  const reply = String((data as { reply?: unknown })?.reply ?? '').trim();
  if (!reply) throw new Error('respuesta vacía');
  return { reply, items: sanitize((data as { items?: unknown })?.items) };
}

export function sanitize(raw: unknown): AiItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const n = String(o.n ?? '').trim().slice(0, 90);
    return { n, ml: o.ml === true || liquidName(n), g: Number(o.g), k: Number(o.k), p: Number(o.p), c: Number(o.c), f: Number(o.f), ...(typeof o.fi === 'number' && o.fi >= 0 && o.fi <= 100 ? { fi: o.fi } : {}) };
  }).filter((x) => x.n && [x.g, x.k, x.p, x.c, x.f].every(Number.isFinite) && x.g > 0 && x.g <= 3000 && x.k >= 0 && x.k <= 4000 && x.p >= 0 && x.p <= 300 && x.c >= 0 && x.c <= 600 && x.f >= 0 && x.f <= 300);
}

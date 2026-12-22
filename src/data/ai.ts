import { supabase } from './supabase';

/** La función de servidor exige sesión iniciada: se distingue ese caso (401) para pedirle a la persona que entre. */
export const NEEDS_LOGIN = 'needs-login';
/** El servidor responde 503 mientras no tenga una clave de Claude válida (secreto ANTHROPIC_API_KEY). */
export const NOT_CONFIGURED = 'ai-not-configured';
/** 429: se alcanzó el límite diario de usos. 402: la clave de Claude se quedó sin saldo. */
export const DAILY_LIMIT = 'ai-limit';
export const NO_CREDIT = 'ai-no-credit';
const asAiError = (e: unknown): Error => {
  const status = (e as { context?: { status?: number } })?.context?.status;
  const code = status === 401 ? NEEDS_LOGIN : status === 503 ? NOT_CONFIGURED : status === 429 ? DAILY_LIMIT : status === 402 ? NO_CREDIT : null;
  return code ? new Error(code) : (e as Error);
};
/** Mensaje para la persona según el fallo; `fallback` cubre los errores de red u otros. */
export const aiErrorText = (e: unknown, fallback: string): string => {
  const m = e instanceof Error ? e.message : '';
  if (m === NEEDS_LOGIN) return 'Inicia sesión en Perfil → Cuenta para usar la IA.';
  if (m === NOT_CONFIGURED) return 'La IA aún no está activada en el servidor. Mientras tanto, usa Buscar o Crear.';
  if (m === DAILY_LIMIT) return 'Llegaste al límite de usos de la IA por hoy. Mañana se renueva; mientras tanto, usa Buscar o Crear.';
  if (m === NO_CREDIT) return 'La cuenta de Claude se quedó sin saldo. Cárgale crédito en la consola de Claude.';
  return fallback;
};

export interface AiItem { n: string; g: number; k: number; p: number; c: number; f: number }

/** Estima alimentos y macros a partir de un texto, usando la Edge Function `estimate-meal` (la clave de la API vive solo en el servidor). */
export async function estimateMeal(text: string): Promise<AiItem[]> {
  if (!supabase) throw new Error('La IA requiere conectar Supabase.');
  const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { text } });
  if (error) throw asAiError(error);
  return sanitize((data as { items?: unknown })?.items);
}

/** Estima los alimentos de una foto (JPEG en base64), con una nota opcional. Misma función de servidor que el texto. */
export async function estimatePhoto(base64: string, note?: string): Promise<AiItem[]> {
  if (!supabase) throw new Error('La IA requiere conectar Supabase.');
  const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { image: base64, mime: 'image/jpeg', text: note?.trim() || undefined } });
  if (error) throw asAiError(error);
  return sanitize((data as { items?: unknown })?.items);
}

export function sanitize(raw: unknown): AiItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return { n: String(o.n ?? '').trim().slice(0, 60), g: Number(o.g), k: Number(o.k), p: Number(o.p), c: Number(o.c), f: Number(o.f) };
  }).filter((x) => x.n && [x.g, x.k, x.p, x.c, x.f].every(Number.isFinite) && x.g > 0 && x.g <= 3000 && x.k >= 0 && x.k <= 4000 && x.p >= 0 && x.p <= 300 && x.c >= 0 && x.c <= 600 && x.f >= 0 && x.f <= 300);
}

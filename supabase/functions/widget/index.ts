// Datos del widget del iPhone. No usa la sesión de la app: cada widget tiene su propia clave al azar, que nace aquí,
// vive solo en ese teléfono (en la base queda su huella) y sirve únicamente para esto. Ver la migración 0006.
// Desplegar sin verificación de JWT: la función valida la clave por su cuenta.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { widgetView, type Change, type Main } from './view.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin las que se confunden (I, L, O, 0, 1)
const CODE_MS = 24 * 3600_000, MAX_WAITING = 3000;
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const hash = async (s: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
function newCode() {
  let out = '';
  while (out.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(12))) if (b < 248 && out.length < 6) out += LETTERS[b % 31];
  return out;
}
const must = <T>(r: { data: T; error: unknown }): T => { if (r.error) throw r.error; return r.data; };
const shift = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
/** El día lo pone el teléfono (su hora local): se acepta solo si es hoy en algún lugar del mundo. */
function dayOk(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) return false;
  return Math.abs(Date.parse(day) + 43_200_000 - Date.now()) <= 28 * 3600_000;
}

type Link = { id: string; user_id: string | null; code: string | null; code_until: string | null };

/** Widget sin unir a una cuenta: entrega su código, renovado si venció, y la clave si aún no tiene una válida. */
async function waiting(link: Link | null) {
  if (link?.code && Date.parse(link.code_until ?? '') > Date.now() + 600_000) return json({ code: link.code });
  const code = newCode(), code_until = new Date(Date.now() + CODE_MS).toISOString();
  if (link) { must(await db.from('widget_links').update({ code, code_until }).eq('id', link.id).is('user_id', null)); return json({ code }); }
  const { count, error } = await db.from('widget_links').select('id', { count: 'exact', head: true }).is('user_id', null);
  if (error) throw error;
  if ((count ?? 0) >= MAX_WAITING) return json({ error: 'Intenta más tarde' }, 429);
  const device = hex(crypto.getRandomValues(new Uint8Array(32)));
  must(await db.from('widget_links').insert({ token_hash: await hash(device), code, code_until }));
  return json({ code, device });
}

async function view(user: string, day: string) {
  const week = Array.from({ length: 7 }, (_, i) => shift(day, i - 6));
  const [main, logs, change] = await Promise.all([
    db.from('user_state').select('profile:data->profile,targets:data->targets,supps:data->supps').eq('user_id', user).maybeSingle(),
    db.from('day_logs').select('day,data').eq('user_id', user).in('day', week),
    db.from('widget_changes').select('water,sup').eq('user_id', user).eq('day', day).maybeSingle(),
  ]);
  const days = Object.fromEntries(must(logs)!.map((r) => [r.day, r.data]));
  return json({ day, view: widgetView(must(main) as Main | null, days, must(change) as Change | null, day, week) });
}

Deno.serve(async (req) => {
  try {
    const device = req.headers.get('x-widget') ?? '';
    const link = /^[0-9a-f]{64}$/.test(device)
      ? must(await db.from('widget_links').select('id,user_id,code,code_until').eq('token_hash', await hash(device)).maybeSingle()) as Link | null : null;
    if (req.method === 'GET') {
      const day = new URL(req.url).searchParams.get('day');
      if (!dayOk(day)) return json({ error: 'Día inválido' }, 400);
      return link?.user_id ? await view(link.user_id, day) : await waiting(link);
    }
    if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
    if (!link?.user_id) return json({ error: 'Widget sin cuenta' }, 401);
    const b = await req.json().catch(() => null) as { day?: unknown; water?: unknown; sup?: unknown; n?: unknown } | null;
    if (!b || !dayOk(b.day)) return json({ error: 'Día inválido' }, 400);
    const water = b.water === 1 || b.water === -1 ? b.water : 0;
    let sup: Record<string, number> = {};
    if (typeof b.sup === 'string') {
      const main = must(await db.from('user_state').select('supps:data->supps').eq('user_id', link.user_id).maybeSingle()) as Main | null;
      const s = main?.supps?.find((x) => x.id === b.sup);
      if (s && Number.isInteger(b.n) && (b.n as number) >= 0 && (b.n as number) <= s.x) sup = { [s.id]: b.n as number };
    }
    if (!water && !Object.keys(sup).length) return json({ error: 'Cambio inválido' }, 400);
    must(await db.rpc('add_widget_change', { p_user: link.user_id, p_day: b.day, p_water: water, p_sup: sup }));
    return await view(link.user_id, b.day);
  } catch (e) {
    console.error(e);
    return json({ error: 'No disponible' }, 500);
  }
});

// Edge Function (Deno): conecta cada cuenta de NutriPlan con Strava (solo lectura de actividades).
//
// Secretos necesarios:  STRAVA_CLIENT_ID y STRAVA_CLIENT_SECRET (de tu app en strava.com/settings/api).
// En Strava, "Authorization Callback Domain" = el dominio de este proyecto (<ref>.supabase.co).
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta Supabase solo. Los tokens de Strava nunca llegan a la app.
//
//   GET  ?code&state       → regreso de Strava (sin JWT): guarda los tokens y redirige a la app.
//   POST {action:'connect', ret}            → URL de autorización de Strava.
//   POST {action:'status'}                  → {connected}
//   POST {action:'activities', from, to}    → actividades con calorías (YYYY-MM-DD, máx. 31 días)
//   POST {action:'disconnect'}              → revoca en Strava y borra los tokens.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const CLIENT_ID = Deno.env.get('STRAVA_CLIENT_ID') ?? '';
const CLIENT_SECRET = Deno.env.get('STRAVA_CLIENT_SECRET') ?? '';
const admin = createClient(SB_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CALLBACK = `${SB_URL}/functions/v1/strava`;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// ---- state firmado (HMAC) para saber qué cuenta vuelve de Strava sin exponer tokens ----
const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hmacKey = () => crypto.subtle.importKey('raw', enc.encode(CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
async function signState(p: { uid: string; ret: string; exp: number }) {
  const body = b64u(enc.encode(JSON.stringify(p)));
  return `${body}.${b64u(await crypto.subtle.sign('HMAC', await hmacKey(), enc.encode(body)))}`;
}
async function readState(s: string): Promise<{ uid: string; ret: string; exp: number } | null> {
  try {
    const [body, sig] = s.split('.');
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(), unb64u(sig), enc.encode(body)))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}
const validRet = (u: unknown): u is string => typeof u === 'string' && u.length < 500 && /^(exp|exps|nutriplan|https?):\/\//.test(u);
const withParam = (u: string, k: string, v: string) => `${u}${u.includes('?') ? '&' : '?'}${k}=${encodeURIComponent(v)}`;

async function userId(req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  return data.user?.id ?? null;
}

// ---- Strava ----
interface Tokens { access_token: string; refresh_token: string; expires_at: number; athlete?: { id: number }; scope?: string }
async function tokenCall(params: Record<string, string>): Promise<Tokens> {
  const r = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params }),
  });
  if (!r.ok) throw new Error(`strava-token ${r.status}`);
  return await r.json();
}
async function accessToken(uid: string): Promise<string | null> {
  const { data: row } = await admin.from('strava_connections').select('*').eq('user_id', uid).maybeSingle();
  if (!row) return null;
  if (row.expires_at > Math.floor(Date.now() / 1000) + 60) return row.access_token;
  try {
    const t = await tokenCall({ grant_type: 'refresh_token', refresh_token: row.refresh_token });
    await admin.from('strava_connections').update({ access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at, updated_at: new Date().toISOString() }).eq('user_id', uid);
    return t.access_token;
  } catch {
    await admin.from('strava_connections').delete().eq('user_id', uid); // autorización revocada: pide reconectar
    return null;
  }
}
const sg = async (path: string, tok: string) => fetch(`https://www.strava.com/api/v3${path}`, { headers: { Authorization: `Bearer ${tok}` } });
const DAY = /^\d{4}-\d{2}-\d{2}$/;

async function activities(uid: string, from: string, to: string) {
  if (!DAY.test(from) || !DAY.test(to) || to < from) return json({ error: 'Fechas inválidas' }, 400);
  const span = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  if (!(span >= 0 && span <= 31)) return json({ error: 'Rango demasiado largo' }, 400);
  const tok = await accessToken(uid);
  if (!tok) return json({ error: 'disconnected' }, 409);
  // Strava filtra por UTC: se pide con 1 día de margen y se recorta por la fecha local de cada actividad.
  const after = Math.floor(Date.parse(from) / 1000) - 86_400, before = Math.floor(Date.parse(to) / 1000) + 2 * 86_400;
  const r = await sg(`/athlete/activities?after=${after}&before=${before}&per_page=100`, tok);
  if (r.status === 401) { await admin.from('strava_connections').delete().eq('user_id', uid); return json({ error: 'disconnected' }, 409); }
  if (!r.ok) return json({ error: `strava ${r.status}` }, 502);
  const list = ((await r.json()) as Record<string, unknown>[]).filter((a) => {
    const d = String(a.start_date_local ?? '').slice(0, 10);
    return d >= from && d <= to;
  }).slice(0, 40);
  // La lista de Strava no trae calorías: se piden en el detalle de cada actividad.
  const detail = await Promise.allSettled(list.map(async (a) => {
    const d = await sg(`/activities/${a.id}`, tok);
    return d.ok ? ((await d.json()) as { calories?: number }).calories : undefined;
  }));
  const out = list.map((a, i) => {
    const c = detail[i].status === 'fulfilled' ? Number((detail[i] as PromiseFulfilledResult<number | undefined>).value) : NaN;
    return {
      id: String(a.id), n: String(a.name ?? 'Actividad').slice(0, 60), sp: String(a.sport_type ?? a.type ?? ''),
      k: Number.isFinite(c) && c > 0 ? Math.round(c) : null,
      min: Math.round(Number(a.moving_time ?? 0) / 60), km: Math.round(Number(a.distance ?? 0) / 100) / 10,
      d: String(a.start_date_local).slice(0, 10),
    };
  });
  return json({ activities: out });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (!CLIENT_ID || !CLIENT_SECRET) return json({ error: 'strava-not-configured' }, 503);
  const url = new URL(req.url);

  // Regreso de Strava (navegador, sin JWT).
  if (req.method === 'GET') {
    const st = await readState(url.searchParams.get('state') ?? '');
    if (!st || !validRet(st.ret)) return new Response('Enlace inválido o vencido. Vuelve a NutriPlan e intenta conectar de nuevo.', { status: 400 });
    const back = (status: string) => Response.redirect(withParam(st.ret, 'strava', status), 302);
    const code = url.searchParams.get('code');
    const scope = url.searchParams.get('scope') ?? '';
    if (url.searchParams.get('error') || !code) return back('denied');
    if (!scope.includes('activity:read')) return back('scope');
    try {
      const t = await tokenCall({ grant_type: 'authorization_code', code });
      const { error } = await admin.from('strava_connections').upsert({
        user_id: st.uid, athlete_id: t.athlete?.id ?? 0, access_token: t.access_token, refresh_token: t.refresh_token,
        expires_at: t.expires_at, scope, updated_at: new Date().toISOString(),
      });
      return back(error ? 'error' : 'ok');
    } catch { return back('error'); }
  }

  // Acciones de la app (con sesión iniciada).
  const uid = await userId(req);
  if (!uid) return json({ error: 'Inicia sesión' }, 401);
  try {
    const b = await req.json();
    if (b.action === 'connect') {
      if (!validRet(b.ret)) return json({ error: 'ret inválido' }, 400);
      const state = await signState({ uid, ret: b.ret, exp: Date.now() + 10 * 60_000 });
      const q = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: CALLBACK, response_type: 'code', approval_prompt: 'auto', scope: 'activity:read_all', state });
      return json({ url: `https://www.strava.com/oauth/authorize?${q}` });
    }
    if (b.action === 'status') {
      const { data } = await admin.from('strava_connections').select('user_id').eq('user_id', uid).maybeSingle();
      return json({ connected: !!data });
    }
    if (b.action === 'activities') return await activities(uid, String(b.from), String(b.to));
    if (b.action === 'disconnect') {
      const tok = await accessToken(uid);
      if (tok) await fetch('https://www.strava.com/oauth/deauthorize', { method: 'POST', headers: { Authorization: `Bearer ${tok}` } }).catch(() => {});
      await admin.from('strava_connections').delete().eq('user_id', uid);
      return json({ ok: true });
    }
    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

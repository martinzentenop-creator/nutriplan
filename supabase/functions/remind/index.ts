// Envía los recordatorios (Web Push) a los teléfonos que los activaron.
//  - La base la llama cada 5 minutos con la clave interna `x-remind-key` (ver migración 0005).
//  - La app la llama con la sesión de la persona para mandar un aviso de prueba a su propio teléfono.
// Las claves VAPID se crean solas la primera vez y la privada nunca sale del servidor.
// Desplegar sin verificación de JWT: la función valida ambos accesos por su cuenta.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { dueNotices, localTime, type Notice } from './due.ts';

const APP = 'https://martinzentenop-creator.github.io/nutriplan/';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

type Device = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; tz: string; prefs: Record<string, unknown>; sent: Record<string, string> };
type Keys = { public_key: string; private_key: string };

async function vapid(): Promise<Keys> {
  const read = async () => (await db.from('push_keys').select('public_key,private_key').eq('id', 1).maybeSingle()).data as Keys | null;
  const old = await read();
  if (old) return old;
  const k = webpush.generateVAPIDKeys();
  await db.from('push_keys').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
  const made = await read();
  if (!made) throw new Error('sin claves');
  return made;
}

/** Envía un aviso. 'gone' = ese teléfono ya no lo acepta (app borrada o permiso retirado). */
async function send(d: Device, n: Pick<Notice, 'key' | 'title' | 'body' | 'path'>, k: Keys): Promise<'ok' | 'gone' | 'error'> {
  // Formato «declarative web push»: iOS lo muestra directo; en los demás lo lee sw.js.
  const payload = JSON.stringify({ web_push: 8030, notification: { title: n.title, body: n.body, navigate: APP + n.path, tag: n.key, lang: 'es' } });
  try {
    const r = webpush.generateRequestDetails({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, {
      TTL: 1800, urgency: 'high', vapidDetails: { subject: APP, publicKey: k.public_key, privateKey: k.private_key },
    });
    const { 'Content-Length': _, ...headers } = r.headers as Record<string, string>;
    const res = await fetch(r.endpoint, { method: 'POST', headers, body: r.body, redirect: 'error', signal: AbortSignal.timeout(10_000) });
    if (res.ok) return 'ok';
    console.error('push', new URL(d.endpoint).host, res.status, (await res.text()).slice(0, 200));
    return res.status === 404 || res.status === 410 ? 'gone' : 'error';
  } catch (e) { console.error('push', String(e).slice(0, 200)); return 'error'; }
}

const claim = async (id: string, key: string, stamp: string | null) => (await db.rpc('claim_reminder', { p_id: id, p_key: key, p_stamp: stamp })).data === true;
const drop = (id: string) => db.from('push_devices').delete().eq('id', id);

async function runDue() {
  const now = Date.now(), k = await vapid();
  let sent = 0, failed = 0, gone = 0;
  for (let from = 0; ; from += 200) {
    const { data, error } = await db.from('push_devices').select('*').order('id').range(from, from + 199);
    if (error) throw error;
    const devices = data as Device[];
    if (!devices.length) break;
    // Un dato raro de una persona no puede dejar sin avisos a las demás.
    const days = new Map(devices.map((d) => { try { return [d.id, localTime(now, d.tz).day]; } catch { return [d.id, '1970-01-01']; } }));
    const users = [...new Set(devices.map((d) => d.user_id))];
    const [main, logs] = await Promise.all([
      db.from('user_state').select('user_id,fast:data->fast,weights:data->weights,water:data->targets->water').in('user_id', users),
      db.from('day_logs').select('user_id,day,meals:data->meals,water:data->water').in('user_id', users).in('day', [...new Set(days.values())]),
    ]);
    if (main.error || logs.error) throw main.error ?? logs.error;
    await Promise.all(devices.map(async (d) => {
      const m = main.data!.find((x) => x.user_id === d.user_id), l = logs.data!.find((x) => x.user_id === d.user_id && x.day === days.get(d.id));
      const known = { day: l as never, main: m ? { fast: m.fast, weights: m.weights ?? [], targets: { water: m.water } } as never : null };
      let due: Notice[] = [];
      try { due = dueNotices(d.prefs, d.sent, d.tz, now, known); } catch (e) { console.error('dato inválido', d.id, String(e).slice(0, 120)); }
      for (const n of due) {
        if (!(await claim(d.id, n.key, n.stamp))) continue; // otra ejecución ya lo envió
        const r = await send(d, n, k);
        if (r === 'ok') sent++;
        else if (r === 'gone') { gone++; await drop(d.id); break; }
        else { failed++; await claim(d.id, n.key, null); } // se reintenta en la próxima vuelta
      }
    }));
    if (devices.length < 200) break;
  }
  return { sent, failed, gone };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
  try {
    const key = req.headers.get('x-remind-key');
    if (key) {
      const { data: ok } = await db.rpc('check_remind_key', { p_key: key });
      return ok === true ? json(await runDue()) : json({ error: 'No autorizado' }, 401);
    }
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
    const { data } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!data.user) return json({ error: 'Inicia sesión' }, 401);
    const endpoint = (await req.json().catch(() => null))?.endpoint;
    if (typeof endpoint !== 'string') return json({ error: 'Falta el teléfono' }, 400);
    const { data: d } = await db.from('push_devices').select('*').eq('user_id', data.user.id).eq('endpoint', endpoint).maybeSingle();
    if (!d) return json({ error: 'Teléfono no registrado' }, 404);
    if (!(await claim(d.id, 'test', String(Math.floor(Date.now() / 10_000))))) return json({ error: 'Espera unos segundos' }, 429);
    const r = await send(d as Device, { key: 'test', title: 'Recordatorios activados', body: 'Así te voy a avisar.', path: '' }, await vapid());
    if (r === 'gone') await drop(d.id);
    return json({ result: r }, r === 'ok' ? 200 : r === 'gone' ? 410 : 502);
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo enviar' }, 500);
  }
});

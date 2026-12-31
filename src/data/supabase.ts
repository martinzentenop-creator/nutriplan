import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { mainPart, mergeRemote, type MainPart } from '@/domain/sync';
import type { AppState, DayLog } from '@/domain/types';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** `null` si el proyecto no tiene Supabase configurado: la app funciona solo en local. */
export const supabase: SupabaseClient | null =
  URL && KEY
    ? createClient(URL, KEY, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } })
    : null;

export const cloudEnabled = !!supabase;

const sent = new Map<string, string>(); // cache de lo último enviado, para no repetir escrituras

/** Descarga lo remoto, lo fusiona con lo local y sube lo que cambió. Devuelve el estado fusionado. */
export async function syncWithCloud(local: AppState): Promise<AppState> {
  if (!supabase) return local;
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess.session?.user.id;
  if (!uid) return local;

  const since = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);
  const [m, d] = await Promise.all([
    supabase.from('user_state').select('data').eq('user_id', uid).maybeSingle(),
    supabase.from('day_logs').select('day,data').eq('user_id', uid).gte('day', since),
  ]);
  if (m.error) throw m.error;
  if (d.error) throw d.error;

  const remoteDays: Record<string, DayLog> = {};
  for (const r of d.data ?? []) remoteDays[r.day as string] = r.data as DayLog;
  const merged = mergeRemote(local, (m.data?.data as MainPart) ?? null, remoteDays);

  const mainStr = JSON.stringify(mainPart(merged));
  if (sent.get('main') !== mainStr) {
    const { error } = await supabase.from('user_state').upsert({ user_id: uid, data: mainPart(merged), updated_at: new Date().toISOString() });
    if (error) throw error;
    sent.set('main', mainStr);
  }
  const rows = Object.entries(merged.log)
    .filter(([ds, day]) => sent.get(ds) !== JSON.stringify(day))
    .map(([ds, day]) => ({ user_id: uid, day: ds, data: day, updated_at: new Date().toISOString() }));
  if (rows.length) {
    const { error } = await supabase.from('day_logs').upsert(rows);
    if (error) throw error;
    rows.forEach((r) => sent.set(r.day, JSON.stringify(r.data)));
  }
  return merged;
}

export async function wipeCloud(): Promise<void> {
  if (!supabase) return;
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess.session?.user.id;
  if (!uid) return;
  await supabase.from('day_logs').delete().eq('user_id', uid);
  await supabase.rpc('take_widget_changes');
  const photos = supabase.storage.from('fotos');
  for (;;) {
    const { data } = await photos.list(uid, { limit: 100 });
    if (!data?.length) break;
    const { data: gone, error } = await photos.remove(data.map((f) => `${uid}/${f.name}`));
    if (error || !gone?.length) break;
  }
  sent.clear();
}

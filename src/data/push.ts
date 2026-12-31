import { Platform } from 'react-native';
import { DEFAULT_PREFS, type Prefs } from '@/domain/reminders';
import { supabase } from './supabase';

// Recordatorios en la web instalada (iPhone: iOS 16.4 o superior y con la app en la pantalla de inicio).
const VAPID = process.env.EXPO_PUBLIC_VAPID_KEY;
const STORE = 'nutriplan-reminders';

/** 'install' = iPhone sin la app en la pantalla de inicio: Apple solo permite avisos desde ahí. */
export type PushSupport = 'ok' | 'install' | 'blocked' | 'none';

export function pushSupport(): PushSupport {
  if (Platform.OS !== 'web' || !supabase || !VAPID || typeof navigator === 'undefined') return 'none';
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (apple && !window.matchMedia('(display-mode: standalone)').matches && !(navigator as { standalone?: boolean }).standalone) return 'install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'none';
  return Notification.permission === 'denied' ? 'blocked' : 'ok';
}

/** Preferencias guardadas en este teléfono, o null si los recordatorios están apagados. */
export function loadPrefs(): Prefs | null {
  if (Platform.OS !== 'web') return null;
  try { const p = JSON.parse(localStorage.getItem(STORE) ?? 'null'); return p ? { ...DEFAULT_PREFS, ...p } : null; } catch { return null; }
}

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function subscription(): Promise<PushSubscription> {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error('sin service worker')), 10_000))]);
  const old = await reg.pushManager.getSubscription(), key = bytes(VAPID!), used = old?.options.applicationServerKey;
  if (old && (!used || String(new Uint8Array(used)) === String(key))) return old;
  await old?.unsubscribe(); // se creó con otra clave: ya no sirve
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

/** Registra este teléfono en la cuenta con sus horarios. Devuelve su dirección de avisos. */
async function register(prefs: Prefs): Promise<string> {
  const { endpoint, keys } = (await subscription()).toJSON();
  const { error } = await supabase!.from('push_devices').upsert({
    endpoint, p256dh: keys!.p256dh, auth: keys!.auth, prefs, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,endpoint' });
  if (error) throw error;
  return endpoint!;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Guarda al instante en el teléfono y, cuando dejas de mover la hora, en la cuenta. */
export function savePrefs(prefs: Prefs, onDone: (ok: boolean) => void) {
  localStorage.setItem(STORE, JSON.stringify(prefs));
  clearTimeout(timer);
  timer = setTimeout(() => { register(prefs).then(() => onDone(true), () => onDone(false)); }, 700);
}

/** Pide permiso, registra el teléfono y manda un aviso de prueba. 'denied' = la persona no dio permiso. */
export async function enablePush(prefs: Prefs): Promise<'ok' | 'denied'> {
  // Tiene que ser lo primero: iOS solo muestra la pregunta como respuesta directa a un toque.
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const endpoint = await register(prefs);
  localStorage.setItem(STORE, JSON.stringify(prefs));
  const { error } = await supabase!.functions.invoke('remind', { body: { endpoint } });
  if (error) throw error;
  return 'ok';
}

/** Apaga los avisos en este teléfono. Aunque falle la red, al darse de baja aquí dejan de llegar. */
export async function disablePush(): Promise<void> {
  if (Platform.OS !== 'web') return;
  clearTimeout(timer);
  localStorage.removeItem(STORE);
  try {
    const reg = await navigator.serviceWorker?.getRegistration(), sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    const { data } = await supabase!.auth.getSession();
    if (data.session) await supabase!.from('push_devices').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } catch {}
}

/** Al abrir la app: renueva el registro, porque el teléfono puede cambiar de dirección o de zona horaria. */
export async function refreshPush(): Promise<void> {
  const prefs = loadPrefs();
  if (prefs && pushSupport() === 'ok' && Notification.permission === 'granted') await register(prefs).catch(() => {});
}

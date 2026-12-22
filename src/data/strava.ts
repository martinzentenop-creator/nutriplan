import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useSyncExternalStore } from 'react';
import { shift, today } from '@/domain/dates';
import { EMPTY_STRAVA, groupByDay, needsFetch, type StravaAct, type StravaPct, type StravaState } from '@/domain/strava';
import { goTo, webReturnUrl } from '@/ui/web';
import { cloudEnabled, supabase } from './supabase';

const KEY = 'nutriplan-strava-v1';
let state: StravaState = EMPTY_STRAVA;
let ui = { busy: false, err: null as string | null };
let snap = { state, ...ui };
const listeners = new Set<() => void>();
const tried: Record<string, number> = {};

const emit = () => { snap = { state, ...ui }; listeners.forEach((l) => l()); };
const persist = () => AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
const set = (patch: Partial<StravaState>) => { state = { ...state, ...patch }; persist(); emit(); };
const setUi = (patch: Partial<typeof ui>) => { ui = { ...ui, ...patch }; emit(); };

AsyncStorage.getItem(KEY).then((raw) => {
  if (!raw) return;
  try { const o = JSON.parse(raw) as StravaState; state = { ...EMPTY_STRAVA, ...o, days: o.days ?? {} }; emit(); } catch { /* datos corruptos: se ignoran */ }
}).catch(() => {});

type Code = 'needs-login' | 'not-configured' | 'disconnected' | 'network';
class StravaError extends Error { constructor(public code: Code) { super(code); } }

export const STRAVA_MESSAGES: Record<string, string> = {
  'needs-login': 'Inicia sesión en Perfil → Cuenta para conectar Strava.',
  'not-configured': 'Strava aún no está configurado en el servidor (faltan las claves de tu app de Strava).',
  disconnected: 'Tu conexión con Strava venció o fue revocada. Vuelve a conectarla.',
  denied: 'No diste permiso en Strava. Puedes intentarlo de nuevo cuando quieras.',
  scope: 'Strava necesita permiso para leer tus actividades. Al conectar, deja marcada esa casilla.',
  error: 'No pudimos completar la conexión con Strava. Intenta de nuevo.',
  network: 'No pudimos leer Strava ahora. Revisa tu conexión e intenta de nuevo.',
};

/** Llama a la función de servidor `strava` y traduce los errores a códigos propios. */
async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new StravaError('not-configured');
  const { data, error } = await supabase.functions.invoke('strava', { body });
  if (!error) return data as T;
  const res = (error as { context?: Response }).context;
  const status = res?.status;
  if (status === 401) throw new StravaError('needs-login');
  if (status === 409) throw new StravaError('disconnected');
  if (status === 503) throw new StravaError('not-configured');
  throw new StravaError('network');
}

const fail = (e: unknown) => {
  const code = e instanceof StravaError ? e.code : 'network';
  if (code === 'disconnected') { state = { ...state, on: false }; persist(); }
  setUi({ busy: false, err: STRAVA_MESSAGES[code] });
};

async function pull(from: string, to: string) {
  const { activities } = await call<{ activities: StravaAct[] }>({ action: 'activities', from, to });
  const dates: string[] = [];
  for (let d = from; d <= to; d = shift(d, 1)) dates.push(d);
  set({ days: { ...state.days, ...groupByDay(activities ?? [], from, to, dates) }, at: Date.now() });
}

export const stravaActions = {
  /** Abre Strava para dar permiso (solo lectura) y, al volver, descarga los últimos 14 días. */
  async connect() {
    if (!cloudEnabled) return setUi({ err: STRAVA_MESSAGES['not-configured'] });
    setUi({ busy: true, err: null });
    try {
      // En web se va a Strava en la misma pestaña: Safari bloquea las ventanas emergentes. Se vuelve por /strava.
      const web = webReturnUrl();
      const ret = web ?? Linking.createURL('strava');
      const { url } = await call<{ url: string }>({ action: 'connect', ret });
      if (web) return goTo(url);
      const res = await WebBrowser.openAuthSessionAsync(url, ret);
      if (res.type !== 'success') return setUi({ busy: false });
      await stravaActions.finish(String(Linking.parse(res.url).queryParams?.strava ?? 'error'));
    } catch (e) { fail(e); }
  },
  /** Termina la conexión con el resultado que devolvió Strava y descarga los últimos 14 días. */
  async finish(status: string) {
    if (status !== 'ok') return setUi({ busy: false, err: STRAVA_MESSAGES[status] ?? STRAVA_MESSAGES.error });
    setUi({ busy: true, err: null });
    try {
      set({ on: true });
      await pull(shift(today(), -13), today());
      setUi({ busy: false });
    } catch (e) { fail(e); }
  },
  async refresh() {
    if (!state.on || ui.busy) return;
    setUi({ busy: true, err: null });
    try { await pull(shift(today(), -13), today()); setUi({ busy: false }); } catch (e) { fail(e); }
  },
  /** Al ver un día: lo pide una vez si no está guardado (o si es hoy y está viejo). */
  ensure(date: string) {
    if (ui.busy || !needsFetch(state, date, today(), Date.now())) return;
    if (tried[date] && Date.now() - tried[date] < 600_000) return;
    tried[date] = Date.now();
    setUi({ busy: true });
    pull(date === today() ? shift(date, -13) : date, date).then(() => setUi({ busy: false }), fail);
  },
  setPct(pct: StravaPct) { set({ pct }); },
  async disconnect() {
    setUi({ busy: true, err: null });
    try { await call({ action: 'disconnect' }); } catch { /* aunque falle la red, se deja de usar Strava aquí */ }
    Object.keys(tried).forEach((k) => delete tried[k]);
    state = EMPTY_STRAVA; persist();
    setUi({ busy: false });
  },
};

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useStrava = () => useSyncExternalStore(subscribe, () => snap, () => snap);

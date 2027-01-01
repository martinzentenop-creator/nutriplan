import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as Phone } from 'react-native';
import { calcTargets, refreshTargets } from '@/domain/calc';
import { today } from '@/domain/dates';
import { restrictionsKey, generateWeek, slotOptions, weekDate } from '@/domain/menu';
import { emptyDay } from '@/domain/nutrition';
import { fixedSupps } from '@/domain/supplements';
import { MEALS } from '@/domain/types';
import type { AppState, DayLog, Entry, Exercise, Fast, Food, MealKey, MeasureEntry, Profile, SavedMeal, Supplement } from '@/domain/types';
import { mainPart, mergeRemote } from '@/domain/sync';
import { cloudEnabled, supabase, syncWithCloud, wipeCloud } from './supabase';
import { setChat } from './ai';
import { disablePush, refreshPush } from './push';
import { applyWidgetChange, takeWidgetChanges } from './widget';
import { initialState, loadState, saveState } from './storage';

type SyncStatus = 'off' | 'signed-out' | 'syncing' | 'ok' | 'error';

interface Store {
  ready: boolean;
  state: AppState;
  sync: SyncStatus;
  day: (ds: string) => DayLog;
  finishOnboarding: (p: Profile) => void;
  addEntries: (ds: string, meal: MealKey, entries: Entry[]) => void;
  removeEntry: (ds: string, meal: MealKey, id: string) => void;
  replaceEntry: (ds: string, meal: MealKey, entry: Entry) => void;
  /** Pone la foto a lo recién agregado, cuando termina de subir. */
  setEntryImage: (ds: string, ids: string[], img: string) => void;
  addWater: (ds: string, delta: number) => void;
  /** Agrega el ejercicio o reemplaza el que tenga el mismo id. */
  saveExercise: (ds: string, x: Exercise) => void;
  removeExercise: (ds: string, id: string) => void;
  logWeight: (w: number) => void;
  logMeasures: (m: Omit<MeasureEntry, 'd'>) => void;
  setFast: (f: Fast | null) => void;
  saveMeal: (m: SavedMeal) => void;
  removeMeal: (id: string) => void;
  saveSupp: (x: Supplement) => void;
  /** Fija cuántas tomas de un suplemento llevas ese día. */
  takeSupp: (ds: string, id: string, n: number) => void;
  /** Cambia la meta diaria: gasto medido y/o ajuste manual. */
  tuneTargets: (t: Pick<Profile, 'tdee' | 'adj'>) => void;
  addCustomFood: (f: Food) => void;
  ensureWeek: () => void;
  newWeek: () => void;
  swapWeekMeal: (day: number, meal: MealKey) => void;
  toggleChecked: (fid: string, v: boolean) => void;
  resetAll: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState());
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncStatus>(cloudEnabled ? 'signed-out' : 'off');
  const stateRef = useRef(state);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSync = useCallback(async (collect: boolean) => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setSync('signed-out'); return; }
    setSync('syncing');
    try {
      const synced = await syncWithCloud(stateRef.current);
      // Mientras se sincronizaba pudiste agregar algo: se fusiona con el estado actual en vez de reemplazarlo.
      const keep = (next: AppState) => { stateRef.current = next; setState(next); saveState(next); };
      keep(refreshTargets(mergeRemote(stateRef.current, mainPart(synced), synced.log)));
      const changes = collect ? await takeWidgetChanges() : [];
      if (changes.length) {
        const log = { ...stateRef.current.log };
        for (const c of changes) log[c.day] = { ...applyWidgetChange(log[c.day] ?? emptyDay(), c), u: Date.now() };
        keep({ ...stateRef.current, log });
      }
      // El widget lee la lista desde la cuenta: se guarda ahí la fija. Va después de fusionar, para no pisar lo que ya había.
      const { profile, supps } = stateRef.current, fixed = fixedSupps(supps), fix = !!profile && fixed !== supps;
      if (fix) keep({ ...stateRef.current, supps: fixed, u: Date.now() });
      if (changes.length || fix) await syncWithCloud(stateRef.current);
      setSync('ok');
    } catch { setSync('error'); }
  }, []);
  const syncNow = useCallback(() => runSync(true), [runSync]);

  useEffect(() => {
    loadState().then((s) => { stateRef.current = s; setState(s); setReady(true); });
  }, []);

  useEffect(() => {
    if (!supabase || !ready) return;
    // onAuthStateChange emite INITIAL_SESSION al suscribirse, lo que dispara la primera sincronización.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      syncNow();
      if (event === 'SIGNED_OUT') disablePush();
      // Fuera de este aviso: Supabase no permite consultas mientras lo está entregando.
      else if (event === 'INITIAL_SESSION') setTimeout(refreshPush, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [ready, syncNow]);

  useEffect(() => {
    if (!cloudEnabled || !ready) return;
    // Al volver a la app se trae lo tocado en el widget; al salir se sube lo que aún estaba en espera.
    const sub = Phone.addEventListener('change', (s) => {
      if (s === 'active') syncNow();
      // Al salir solo se sube: si el teléfono cierra la app a la mitad, lo del widget sigue esperando en el servidor.
      else if (timer.current) { clearTimeout(timer.current); timer.current = null; runSync(false); }
    });
    return () => sub.remove();
  }, [ready, syncNow, runSync]);

  /** Aplica un cambio, marca la fecha de modificación, guarda local y programa la sincronización. */
  const mutate = useCallback((fn: (s: AppState) => AppState, touchMain = true) => {
    const next = fn(stateRef.current);
    const stamped = touchMain ? { ...next, u: Date.now() } : next;
    stateRef.current = stamped;
    setState(stamped);
    saveState(stamped);
    if (cloudEnabled) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { timer.current = null; syncNow(); }, 1500);
    }
  }, [syncNow]);

  const updateDay = useCallback((ds: string, fn: (d: DayLog) => DayLog) => {
    mutate((s) => {
      const cur = s.log[ds] ?? emptyDay();
      return { ...s, log: { ...s.log, [ds]: { ...fn(cur), u: Date.now() } } };
    }, false);
  }, [mutate]);

  const value = useMemo<Store>(() => ({
    ready, state, sync,
    day: (ds) => state.log[ds] ?? emptyDay(),
    finishOnboarding: (p) => mutate((s) => {
      const td = today();
      const weights = [...s.weights.filter((w) => w.d !== td), { d: td, w: p.weight }];
      // Lo ajustado a mano o medido se conserva mientras no cambien el objetivo, el ritmo ni la actividad.
      const old = s.profile, keep = old && old.goal === p.goal && old.pace === p.pace && old.activity === p.activity;
      const profile = keep ? { ...p, ...(old.tdee ? { tdee: old.tdee, tdeeAt: old.tdeeAt } : {}), ...(old.adj ? { adj: old.adj } : {}) } : p;
      return { ...s, profile, targets: calcTargets(profile), week: null, weights };
    }),
    addEntries: (ds, meal, entries) => updateDay(ds, (d) => ({ ...d, meals: { ...d.meals, [meal]: [...d.meals[meal], ...entries] } })),
    removeEntry: (ds, meal, id) => updateDay(ds, (d) => ({ ...d, meals: { ...d.meals, [meal]: d.meals[meal].filter((e) => e.id !== id) } })),
    replaceEntry: (ds, meal, entry) => updateDay(ds, (d) => ({ ...d, meals: { ...d.meals, [meal]: d.meals[meal].map((e) => (e.id === entry.id ? entry : e)) } })),
    setEntryImage: (ds, ids, img) => updateDay(ds, (d) => ({ ...d, meals: Object.fromEntries(MEALS.map((m) => [m, d.meals[m].map((e) => (ids.includes(e.id) ? { ...e, img } : e))])) as DayLog['meals'] })),
    addWater: (ds, delta) => updateDay(ds, (d) => ({ ...d, water: Math.max(0, Math.min(30, d.water + delta)) })),
    saveExercise: (ds, x) => updateDay(ds, (d) => {
      const ex = d.ex ?? [];
      return { ...d, ex: ex.some((e) => e.id === x.id) ? ex.map((e) => (e.id === x.id ? x : e)) : [...ex, x] };
    }),
    removeExercise: (ds, id) => updateDay(ds, (d) => ({ ...d, ex: (d.ex ?? []).filter((e) => e.id !== id) })),
    logMeasures: (m) => mutate((s) => {
      const td = today(), cur = s.measures.find((x) => x.d === td);
      return { ...s, measures: [...s.measures.filter((x) => x.d !== td), { ...cur, ...m, d: td }] };
    }),
    setFast: (fast) => mutate((s) => ({ ...s, fast })),
    saveMeal: (m) => mutate((s) => ({ ...s, meals: s.meals.some((x) => x.id === m.id) ? s.meals.map((x) => (x.id === m.id ? m : x)) : [m, ...s.meals] })),
    removeMeal: (id) => mutate((s) => ({ ...s, meals: s.meals.filter((x) => x.id !== id) })),
    saveSupp: (x) => mutate((s) => ({ ...s, supps: fixedSupps(s.supps).map((o) => (o.id === x.id ? x : o)) })),
    takeSupp: (ds, id, n) => updateDay(ds, (d) => ({ ...d, sup: { ...d.sup, [id]: n } })),
    tuneTargets: ({ tdee, adj }) => mutate((s) => {
      if (!s.profile) return s;
      const { tdee: old, tdeeAt, adj: _a, ...rest } = s.profile;
      const profile: Profile = { ...rest, ...(tdee ? { tdee, tdeeAt: tdee === old ? tdeeAt : today() } : {}), ...(adj ? { adj } : {}) };
      return { ...s, profile, targets: calcTargets(profile) };
    }),
    logWeight: (w) => mutate((s) => {
      if (!s.profile) return s;
      const td = today();
      const profile = { ...s.profile, weight: w };
      return { ...s, profile, targets: calcTargets(profile), weights: [...s.weights.filter((x) => x.d !== td), { d: td, w }] };
    }),
    addCustomFood: (f) => mutate((s) => (s.custom.some((c) => c.id === f.id) ? s : { ...s, custom: [f, ...s.custom] })),
    ensureWeek: () => {
      const s = stateRef.current;
      if (!s.profile) return;
      const key = restrictionsKey(s.profile).split('|')[1];
      // También se renueva cuando la semana guardada ya terminó.
      if (!s.week || s.week.diet !== s.profile.diet || s.week.av !== key || weekDate(s.week, 6) < today()) mutate((x) => ({ ...x, week: generateWeek(x.profile!) }));
    },
    newWeek: () => mutate((s) => (s.profile ? { ...s, week: generateWeek(s.profile) } : s)),
    swapWeekMeal: (day, meal) => mutate((s) => {
      if (!s.week || !s.profile) return s;
      const options = slotOptions(meal, s.profile);
      if (options.length < 2) return s;
      const cur = s.week.days[day][meal], next = options[(options.indexOf(cur ?? -1) + 1) % options.length];
      return { ...s, week: { ...s.week, days: s.week.days.map((d, i) => (i === day ? { ...d, [meal]: next } : d)) } };
    }),
    toggleChecked: (fid, v) => mutate((s) => (s.week ? { ...s, week: { ...s.week, checked: { ...s.week.checked, [fid]: v } } } : s)),
    resetAll: async () => {
      await disablePush();
      try { await wipeCloud(); } catch {}
      setChat([]);
      mutate(() => ({ ...initialState(), resetAt: Date.now() }));
    },
    syncNow,
  }), [ready, state, sync, mutate, updateDay, syncNow]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

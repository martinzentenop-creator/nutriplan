import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { calcTargets, refreshTargets } from '@/domain/calc';
import { today } from '@/domain/dates';
import { restrictionsKey, generateWeek, weekDate } from '@/domain/menu';
import { emptyDay } from '@/domain/nutrition';
import type { AppState, DayLog, Entry, Food, MealKey, Profile } from '@/domain/types';
import { mainPart, mergeRemote } from '@/domain/sync';
import { cloudEnabled, supabase, syncWithCloud, wipeCloud } from './supabase';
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
  addWater: (ds: string, delta: number) => void;
  logWeight: (w: number) => void;
  addCustomFood: (f: Food) => void;
  ensureWeek: () => void;
  newWeek: () => void;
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

  const syncNow = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setSync('signed-out'); return; }
    setSync('syncing');
    try {
      const synced = await syncWithCloud(stateRef.current);
      // Mientras se sincronizaba pudiste agregar algo: se fusiona con el estado actual en vez de reemplazarlo.
      const merged = refreshTargets(mergeRemote(stateRef.current, mainPart(synced), synced.log));
      stateRef.current = merged;
      setState(merged);
      saveState(merged);
      setSync('ok');
    } catch { setSync('error'); }
  }, []);

  useEffect(() => {
    loadState().then((s) => { stateRef.current = s; setState(s); setReady(true); });
  }, []);

  useEffect(() => {
    if (!supabase || !ready) return;
    // onAuthStateChange emite INITIAL_SESSION al suscribirse, lo que dispara la primera sincronización.
    const { data } = supabase.auth.onAuthStateChange(() => { syncNow(); });
    return () => data.subscription.unsubscribe();
  }, [ready, syncNow]);

  /** Aplica un cambio, marca la fecha de modificación, guarda local y programa la sincronización. */
  const mutate = useCallback((fn: (s: AppState) => AppState, touchMain = true) => {
    const next = fn(stateRef.current);
    const stamped = touchMain ? { ...next, u: Date.now() } : next;
    stateRef.current = stamped;
    setState(stamped);
    saveState(stamped);
    if (cloudEnabled) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { syncNow(); }, 1500);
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
      return { ...s, profile: p, targets: calcTargets(p), week: null, weights };
    }),
    addEntries: (ds, meal, entries) => updateDay(ds, (d) => ({ ...d, meals: { ...d.meals, [meal]: [...d.meals[meal], ...entries] } })),
    removeEntry: (ds, meal, id) => updateDay(ds, (d) => ({ ...d, meals: { ...d.meals, [meal]: d.meals[meal].filter((e) => e.id !== id) } })),
    replaceEntry: (ds, meal, entry) => updateDay(ds, (d) => ({ ...d, meals: { ...d.meals, [meal]: d.meals[meal].map((e) => (e.id === entry.id ? entry : e)) } })),
    addWater: (ds, delta) => updateDay(ds, (d) => ({ ...d, water: Math.max(0, Math.min(30, d.water + delta)) })),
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
    toggleChecked: (fid, v) => mutate((s) => (s.week ? { ...s, week: { ...s.week, checked: { ...s.week.checked, [fid]: v } } } : s)),
    resetAll: async () => {
      try { await wipeCloud(); } catch {}
      mutate(() => ({ ...initialState(), resetAt: Date.now() }));
    },
    syncNow,
  }), [ready, state, sync, mutate, updateDay, syncNow]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

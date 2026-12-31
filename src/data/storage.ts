import AsyncStorage from '@react-native-async-storage/async-storage';
import { refreshTargets } from '@/domain/calc';
import type { AppState } from '@/domain/types';

const KEY = 'nutriplan-state-v2';

export const initialState = (): AppState => ({
  profile: null, targets: null, log: {}, weights: [], custom: [], week: null, meals: [], measures: [], fast: null, supps: [], resetAt: 0, u: 0,
});

export async function loadState(): Promise<AppState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return refreshTargets({ ...initialState(), ...JSON.parse(raw) });
  } catch {}
  return initialState();
}

export async function saveState(s: AppState): Promise<void> {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

import { describe, expect, it } from 'vitest';
import { parsePlate } from '@/data/ai';
import { cleanMicros, microAmount, MICRO_GROUPS, microPct, MICROS } from './micros';
import { entryOf, foodOfEntry, portionOf } from './nutrition';
import type { Entry } from './types';

const item = (n: string, x = {}) => ({ n, ml: false, g: 200, k: 300, p: 20, c: 30, f: 10, fi: 2, ...x });
describe('platos desde una foto', () => {
  it('cada nutriente está en un solo grupo', () => { expect(MICRO_GROUPS.flatMap(([, k]) => k).sort()).toEqual(Object.keys(MICROS).sort()); });
  it('junta todo en un solo plato', () => {
    const p = parsePlate({ n: 'Pollo con arroz', items: [item('Pollo', { mi: { su: 1, fe: 2, cu: 0.05, xx: 9, vc: -1 } }), item(''), item('Arroz', { mi: { fe: 0.35, cu: 0.0012 } })] })!;
    expect(p).toMatchObject({ n: 'Pollo con arroz', ml: false, g: 400, k: 600, p: 40, c: 60, f: 20, fi: 4, parts: ['Pollo', 'Arroz'] });
    expect(p.mi).toEqual({ su: 1, fe: 2.35, cu: 0.0512 });
  });
  it('sin comida devuelve null; un café solo va en ml y con tostadas no', () => {
    expect(parsePlate({ n: '', items: [] })).toBeNull();
    expect(parsePlate({ n: 'Café', items: [item('Café', { ml: true })] })!.ml).toBe(true);
    expect(parsePlate({ n: 'Café con tostadas', items: [item('Café', { ml: true }), item('Tostadas')] })!.ml).toBe(false);
  });
  it('los detalles calzan con los macros', () => {
    const m = cleanMicros({ su: 50, sf: 10, mf: 10, pf: 5, tf: 0, o3: 9 }, 30, 20);
    expect(m.su).toBe(30); expect(m.sf! + m.mf! + m.pf!).toBeCloseTo(20, 1); expect(m.o3).toBe(m.pf);
    const low = cleanMicros({ sf: 4, mf: 4, pf: 2, tf: 0 }, 30, 20);
    expect(low.sf! + low.mf! + low.pf!).toBeCloseTo(19, 1);
  });
  it('se ajustan con la porción y al cambiar los gramos', () => {
    const e: Entry = { id: 'a', fid: 'ai:a', ...item('Plato'), mi: { fe: 4, cu: 0.05 } };
    expect(portionOf([e], 2)[0].mi).toEqual({ fe: 2, cu: 0.025 });
    expect(entryOf(foodOfEntry(e), 100).mi).toEqual({ fe: 2, cu: 0.025 });
  });
  it('textos', () => { expect(microAmount(0.256, 'mg')).toBe('0,26 mg'); expect(microAmount(1234.4, 'mg')).toMatch(/^1\.?234 mg$/); expect(microPct(9, 18)).toBe('50 %'); expect(microPct(3)).toBe(''); });
});

import { describe, expect, it, vi } from 'vitest';
import { widgetView } from '../../supabase/functions/widget/view';

vi.mock('@/data/supabase', () => ({ supabase: null }));
vi.mock('../data/supabase', () => ({ supabase: null }));
const { applyWidgetChange } = await import('@/data/widget');

const D = '2026-12-31', e = { k: 300, p: 20, c: 30, f: 10 };
const main = { profile: { activity: 'sed' }, targets: { kcal: 2000, prot: 150, carb: 200, fat: 60, water: 12 }, supps: [{ id: 'a', n: 'Creatina', x: 2, d: '2026-12-30' }, { id: 'b', n: 'Zinc', x: 1, d: '2027-01-02' }] };
const days = { [D]: { meals: { desayuno: [e], almuerzo: [e, e], merienda: [], cena: [] }, water: 3, ex: [{ k: 200 }], sup: { a: 1 } }, '2026-12-30': { meals: { cena: [e] } } };

describe('widget', () => {
  it('suma el día y el ejercicio igual que la app', () => {
    const v = widgetView(main, days, null, D, ['2026-12-29', '2026-12-30', D])!;
    expect([v.k, v.goal, v.p, v.water, v.meals, v.week]).toEqual([900, 2200, [60, 150], 3, [300, 600, 0, 0], [0, 300, 900]]);
    expect(widgetView({ ...main, profile: { activity: 'mod' } }, days, null, D, [])!.goal).toBe(2100);
    expect(v.sup).toEqual([{ id: 'a', n: 'Creatina', dose: '', x: 2, t: 1 }]);
  });
  it('incluye lo tocado que la app aún no recoge, y la app llega a lo mismo', () => {
    const ch = { water: 2, sup: { a: 2 } }, v = widgetView(main, days, ch, D, [])!;
    const d = applyWidgetChange({ ...days[D], u: 1 } as never, { day: D, ...ch });
    expect([v.water, v.sup[0].t]).toEqual([5, 2]);
    expect([d.water, d.sup]).toEqual([5, { a: 2 }]);
    expect(widgetView(main, days, { water: -9, sup: {} }, D, [])!.water).toBe(0);
  });
  it('sin plan no inventa metas; un día vacío parte en cero', () => {
    expect(widgetView(null, {}, null, D, [])).toBeNull();
    expect(widgetView(main, {}, null, D, [D])).toMatchObject({ k: 0, goal: 2000, water: 0, week: [0] });
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, dueNotices, localTime, type Known } from '../../supabase/functions/remind/due';

const TZ = 'America/Santiago'; // UTC−3 en verano
/** 2026-12-28 es lunes. */
const at = (hhmm: string, day = '2026-12-29') => Date.parse(`${day}T${hhmm}:00-03:00`);
const P = { ...DEFAULT_PREFS, water: true };
const keys = (now: number, known: Known = {}, sent = {}, prefs: Partial<typeof P> = P) => dueNotices(prefs, sent, TZ, now, known).map((n) => n.key);
const main = (x: object) => ({ main: { targets: { water: 8 }, weights: [], ...x } }) as Known;

describe('recordatorios', () => {
  it('usa la hora local del teléfono, también al cambiar de día', () => {
    expect(localTime(at('22:30'), TZ)).toEqual({ day: '2026-12-29', min: 1350, wd: 2 });
    expect(localTime(at('22:30'), 'Europe/Madrid')).toEqual({ day: '2026-12-30', min: 150, wd: 3 });
  });
  it('avisa a la hora de comer, con margen si el servicio se atrasa', () => {
    expect(keys(at('13:29'))).toEqual([]);
    expect(keys(at('13:30'))).toEqual(['almuerzo']);
    expect(keys(at('13:59'))).toEqual(['almuerzo']);
    expect(keys(at('14:00'))).toEqual([]);
    expect(dueNotices(P, {}, TZ, at('13:30'), {})[0].path).toBe('add-food?meal=almuerzo&date=2026-12-29');
  });
  it('no avisa si ya está anotada, apagada, enviada hoy o con hora inválida', () => {
    expect(keys(at('13:30'), { day: { meals: { almuerzo: [{}] } } })).toEqual([]);
    expect(keys(at('13:30'), { day: { meals: { almuerzo: [], desayuno: [{}] } } })).toEqual(['almuerzo']);
    expect(keys(at('13:30'), {}, {}, { ...P, almuerzo: null })).toEqual([]);
    expect(keys(at('13:35'), {}, { almuerzo: '2026-12-29' })).toEqual([]);
    expect(keys(at('13:35'), {}, { almuerzo: '2026-12-28' })).toEqual(['almuerzo']);
    expect(keys(at('13:30'), {}, {}, { almuerzo: '99:99' })).toEqual([]);
  });
  it('agua: solo si vas atrasado', () => {
    expect(keys(at('16:05'), { ...main({}), day: { water: 4 } })).toEqual(['water']);
    expect(keys(at('16:05'), { ...main({}), day: { water: 5 } })).toEqual([]);
    expect(keys(at('16:05'), { ...main({}), day: { water: 1 } }, { water: '2026-12-29-11' })).toEqual(['water']);
  });
  it('peso: el lunes, si no te pesaste en la semana', () => {
    expect(keys(at('08:10', '2026-12-28'), main({ weights: [{ d: '2026-12-21' }] }))).toEqual(['weight']);
    expect(keys(at('08:10', '2026-12-28'), main({ weights: [{ d: '2026-12-23' }] }))).toEqual([]);
    expect(keys(at('08:10'), main({}))).toEqual([]);
  });
  it('ayuno: avisa al cumplirlo y calla las comidas mientras dura', () => {
    const start = at('21:00', '2026-12-28'), fast = main({ fast: { h: 16, start } });
    expect(keys(at('09:00'), fast)).toEqual([]);
    expect(keys(at('13:05'), fast)).toEqual(['fast']);
    expect(keys(at('13:05'), fast, { fast: String(start) })).toEqual([]);
    expect(keys(at('13:30'), fast)).toEqual(['almuerzo']);
  });
});

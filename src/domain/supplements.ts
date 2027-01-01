import type { Supplement } from './types';

/** Los únicos suplementos de la app, en este orden. Sin dosis: esa la define cada persona con su envase o su médico. */
const FIXED: Supplement[] = [{ id: 'creatina', n: 'Creatina', x: 1, d: '' }, { id: 'omega3', n: 'Omega 3', x: 1, d: '' }, { id: 'magnesio', n: 'Magnesio', x: 1, d: '' }];

/** La lista fija, con la dosis, las veces al día y el id (para no perder lo ya marcado) de los que tenías. Devuelve la misma lista si ya está al día. */
export function fixedSupps(saved: Supplement[]): Supplement[] {
  const list = FIXED.map((f) => ({ ...(saved.find((s) => s.n.trim().toLowerCase() === f.n.toLowerCase()) ?? f), n: f.n, d: '' }));
  const same = saved.length === list.length && saved.every((s, i) => s.id === list[i].id && s.n === list[i].n && s.d === '');
  return same ? saved : list;
}

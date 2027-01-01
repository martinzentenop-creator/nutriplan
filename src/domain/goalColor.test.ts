import { expect, it } from 'vitest';
import { goalColor, goalInk, goalProgress } from './goalColor';

it('cambia al acercarse, llega a verde en la meta y ahí se queda', () => {
  expect([0, 400, 1000, 2000, 2600].map((v) => goalProgress(v, 2000))).toEqual([0, 0, 0, 1, 1]);
  expect(goalProgress(1500, 2000)).toBeCloseTo(0.29, 2);
  expect(goalProgress(100, 0)).toBe(1);
  expect(goalColor(0)).toBe('hsl(25, 100%, 55%)'); expect(goalColor(1)).toBe('hsl(142, 65%, 50%)');
  expect(goalInk(0)).toBe('hsl(142, 65%, 100%)'); expect(goalInk(1)).toBe(goalColor(1));
});

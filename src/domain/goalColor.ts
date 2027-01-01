type Hsl = [number, number, number];
const START: Hsl = [25, 100, 55], DONE: Hsl = [142, 65, 50]; // naranjo de la app → verde
/** Desde qué parte de la meta empieza a cambiar el color. */
const FROM = 0.5;

/** 0 mientras falta mucho, 1 al llegar a la meta y también si se pasa. Avanza lento al principio: el verde queda para el final. */
export const goalProgress = (value: number, target: number): number =>
  Math.max(0, Math.min(1, (value / Math.max(1, target) - FROM) / (1 - FROM))) ** 1.8;

const hsl = ([h, s, l]: Hsl) => `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
/** Del naranjo al verde, pasando por amarillo, a medida que se llega a la meta. */
export const goalColor = (p: number): string => hsl(START.map((a, i) => a + (DONE[i] - a) * p) as Hsl);
/** Lo mismo para el número que parte en blanco. */
export const goalInk = (p: number): string => hsl([DONE[0], DONE[1], 100 + (DONE[2] - 100) * p]);

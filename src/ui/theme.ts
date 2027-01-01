/** Paleta de NutriPlan: negro, naranjo y blanco. La app usa siempre el tema oscuro. */
const palette = {
  bg: '#0a0a0a', card: '#171717', ink: '#ffffff', muted: '#a3a3a3', line: '#2b2b2b',
  green: '#ff7a1a', greenDark: '#ff9a4d', greenLight: '#2b1a0d',
  p: '#ff7a1a', c: '#ffffff', f: '#ffb27a', warn: '#e5484d', bad: '#ef4444', onGreen: '#0a0a0a',
  /** Vasos de agua llenos */
  water: '#62c6f2',
  /** Contorno de lo que está vacío o sin marcar */
  glass: '#565656',
};
/** Tipografía de títulos y cifras (Unbounded, licencia OFL): es ancha, por eso va en tamaños chicos. El texto corrido usa la fuente del sistema. */
export const DISPLAY_FONT = 'Unbounded_600SemiBold';
export type Theme = typeof palette;
export const useTheme = (): Theme => palette;

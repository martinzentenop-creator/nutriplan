import type { Avoid, Food } from '@/domain/types';
import { normText } from '@/domain/nutrition';
import rows from './market.json';

/**
 * Catálogo incluido en la app con productos de marcas comunes en supermercados chilenos.
 * Funciona sin conexión. Los valores son REFERENCIALES por 100 g/ml: pueden diferir de la etiqueta real.
 */
type Row = [string, string, string, number, number, number, number, string[], [string, string, number] | null];

const slug = (s: string) => normText(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export interface MarketFood extends Food { brand: string; cat: string }

export const MARKET: MarketFood[] = (rows as Row[]).map(([brand, name, cat, k, p, c, f, tags, u]) => ({
  id: `ref:${slug(brand)}-${slug(name)}`,
  n: `${name} (${brand})`,
  k, p, c, f,
  ...(tags.length ? { tags: tags as Avoid[] } : {}),
  ...(u ? { u } : {}),
  source: 'ref' as const,
  brand, cat,
}));

/** Marcas del catálogo, de la que tiene más productos a la que tiene menos. */
export const MARKET_BRANDS: string[] = (() => {
  const n = new Map<string, number>();
  MARKET.forEach((m) => n.set(m.brand, (n.get(m.brand) ?? 0) + 1));
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')).map(([b]) => b);
})();

export interface MarketQuery { text?: string; brand?: string | null; category?: string | null }

/** Busca en el catálogo por nombre o marca, con filtro opcional de marca y categoría. */
export function searchMarket({ text, brand, category }: MarketQuery, limit = 60): MarketFood[] {
  const words = normText(text ?? '').split(/\s+/).filter(Boolean);
  const b = brand ? slug(brand) : '';
  return MARKET.filter((m) => {
    if (b && slug(m.brand) !== b) return false;
    if (category && m.cat !== category) return false;
    const hay = normText(`${m.n} ${m.brand}`);
    return words.every((w) => hay.includes(w));
  }).slice(0, limit);
}

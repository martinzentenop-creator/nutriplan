import type { Avoid, Food } from '@/domain/types';
import { normText } from '@/domain/nutrition';
import rows from './market.json';
import images from './marketImages.json';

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
  ...(cat === 'beverages' ? { ml: true } : {}),
  ...(tags.length ? { tags: tags as Avoid[] } : {}),
  ...(u ? { u } : {}),
  source: 'ref' as const,
  brand, cat,
})).map((m) => ({ ...m, ...((images as Record<string, string>)[m.id] ? { img: (images as Record<string, string>)[m.id] } : {}) }));

const BY_ID = new Map(MARKET.map((m) => [m.id, m]));
const words = (s: string) => normText(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w.length > 2);
/** Marcas que por sí solas nombran el producto ("unas Doritos"). */
const ALONE = new Set(['doritos', 'coca cola', 'pepsi', 'lays', 'cachantun']);
/** Productos que se reconocen sin nombrar la marca ("un bol de Zucaritas"). */
const KNOWN = ['Zucaritas', 'Chocapic', 'Nutella', 'Oreo', 'Fanta', 'Sprite', 'Sahne-Nuss', 'Bon o Bon', 'Special K', 'Tritón', 'Coca-Cola Zero'];

const found = new Map<string, string | undefined>();
/** Foto del producto de marca que se nombra en un texto libre ("yoghurt Soprole de frutilla"), si está en el catálogo. */
export function brandImage(name: string): string | undefined {
  if (!found.has(name)) found.set(name, findBrandImage(name));
  return found.get(name);
}

function findBrandImage(name: string): string | undefined {
  const t = ` ${normText(name).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const has = (x: string) => t.includes(` ${normText(x).replace(/[^a-z0-9]+/g, ' ').trim()} `);
  let best: string | undefined, score = 0;
  for (const m of MARKET) {
    if (!m.img) continue;
    const brand = normText(m.brand).replace(/[^a-z0-9]+/g, ' ');
    const own = m.n.slice(0, m.n.lastIndexOf(' (')), known = KNOWN.some((k) => normText(own).includes(normText(k)) && has(k));
    if (!known && !has(m.brand)) continue;
    const hits = words(own).filter((w) => !brand.includes(w) && has(w)).length;
    const s = (known ? 5 : 0) + hits + (ALONE.has(brand) ? 0.5 : 0);
    if (s > score) { score = s; best = m.img; }
  }
  return best;
}

/** Imagen de un alimento: la propia, la del catálogo o, si es un texto libre, la de la marca que nombra. Sin ninguna, se usa una ilustración. */
export function imageOf(x: { id?: string; n: string; img?: string }): string | undefined {
  if (x.img) return x.img;
  const known = x.id ? BY_ID.get(x.id) : undefined;
  return known ? known.img : brandImage(x.n);
}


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

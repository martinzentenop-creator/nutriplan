import { liquidName } from '@/domain/liquids';
import type { Avoid, Food } from '@/domain/types';

const BASE = 'https://world.openfoodfacts.org';
/** País cuyo catálogo se muestra en la pestaña Supermercado (etiqueta de Open Food Facts). */
export const COUNTRY = process.env.EXPO_PUBLIC_OFF_COUNTRY ?? 'chile';
export const PAGE_SIZE = 24;
const FIELDS = 'code,product_name,product_name_es,brands,nutriments,allergens_tags,serving_quantity,quantity,categories_tags,image_front_small_url';
// Open Food Facts pide identificar la app en el User-Agent. No incluyas datos personales.
const HEADERS = { 'User-Agent': 'NutriPlan/0.1 (app de nutricion)' };

/** Categorías de la pestaña Supermercado: [etiqueta, categoría de Open Food Facts]. */
export const MARKET_CATEGORIES: [string, string][] = [
  ['Lácteos', 'dairies'], ['Yogures', 'yogurts'], ['Quesos', 'cheeses'], ['Panes', 'breads'], ['Cereales', 'breakfast cereals'],
  ['Pastas', 'pastas'], ['Arroz', 'rices'], ['Aderezos', 'condiments'], ['Snacks', 'snacks'], ['Galletas', 'biscuits'], ['Dulces', 'sweet snacks'], ['Bebidas', 'beverages'],
  ['Carnes', 'meats'], ['Embutidos', 'charcuteries'], ['Conservas', 'canned foods'], ['Congelados', 'frozen foods'], ['Legumbres', 'legumes'],
];

/** Marcas frecuentes en supermercados chilenos, para sugerir mientras escribes. */
export const POPULAR_BRANDS = [
  'Soprole', 'Colun', 'Nestlé', 'Lucchetti', 'Carozzi', 'McKay', 'Costa', 'Watts', 'Líder', 'Jumbo', 'Unimarc', 'Cuisine & Co',
  'Danone', 'Loncoleche', 'Calo', 'Ideal', 'Nutra Bien', 'Cachantun', 'Coca-Cola', 'Pepsi', 'San Jorge', 'PF', 'Sureña', 'Granja Magdalena',
  'Receta del Abuelo', 'Belmont', 'Tucapel', 'Miraflores', 'Evercrisp', 'Bonafide', 'Savory', 'Maggi',
];

/** Etiqueta de marca como la guarda Open Food Facts: minúsculas, sin tildes y con guiones ("Nestlé" → "nestle"). */
export function brandTag(brand: string): string {
  return brand.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  brands?: string;
  nutriments?: Record<string, number | string | undefined>;
  allergens_tags?: string[];
  serving_quantity?: number | string;
  /** Contenido del envase tal como lo escribieron: "1 L", "350 ml", "80 g" */
  quantity?: string;
  categories_tags?: string[];
  image_front_small_url?: string;
}

const ALLERGEN_MAP: Record<string, Avoid> = {
  'en:milk': 'lactosa', 'en:gluten': 'gluten', 'en:eggs': 'huevo', 'en:nuts': 'frutos', 'en:peanuts': 'frutos',
  'en:fish': 'pescado', 'en:crustaceans': 'pescado', 'en:molluscs': 'pescado', 'en:soybeans': 'soya',
};

const n = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
const r1 = (x: number) => Math.round(x * 10) / 10;

const DRINKS = ['en:beverages', 'en:milks', 'en:waters', 'en:sodas', 'en:juices-and-nectars', 'en:dairy-drinks', 'en:plant-based-milk-alternatives'];
/** Se venden por volumen, pero se comen: siguen en gramos. */
const EATEN = /helad|ice.?cream|mayo|ketchup|mostaza|salsa|manjar|yogh?u?rt(?!.*(?:beb|líquid))/i;
/** Siempre se venden listos para beber: si el envase dice gramos, está mal anotado (la leche, el café o el jugo sí pueden venir en polvo). */
const READY = /^(?:aguas?|bebidas?|gaseosas?|coca|cola|pepsi|fanta|sprite|bilz|pap|kem|crush|cervezas?|n[eé]ctar|red ?bull)\b/i;
/** ¿Es líquido? Primero lo que dice el envase (ml o g), después la categoría y el nombre. */
function isLiquidProduct(p: OffProduct, name: string): boolean {
  const q = (p.quantity ?? '').toLowerCase(), tags = p.categories_tags ?? [];
  if (/\d\s*(?:ml|cc|cl|dl|l|lt|lts|litros?)\b/.test(q)) return !EATEN.test(name) || liquidName(name);
  if (/\d\s*(?:g|gr|grs|gramos?|kg|kilos?)\b/.test(q)) return liquidName(name) && (READY.test(name) || tags.includes('en:sodas') || tags.includes('en:waters'));
  return liquidName(name) || (!/polvo|powder|molido|instant|soluble|grano|c[aá]psula/i.test(name) && tags.some((c) => DRINKS.includes(c)));
}

/** Convierte un producto de Open Food Facts a un `Food` (valores por 100 g o 100 ml). `null` si faltan datos. */
export function parseProduct(p: OffProduct): Food | null {
  const nu = p.nutriments ?? {};
  const k = n(nu['energy-kcal_100g']);
  const prot = n(nu['proteins_100g']);
  const carb = n(nu['carbohydrates_100g']);
  const fat = n(nu['fat_100g']);
  const name = (p.product_name_es || p.product_name || '').trim();
  if (!name || [k, prot, carb, fat].some((x) => !Number.isFinite(x))) return null;
  if (k < 0 || k > 950 || prot < 0 || carb < 0 || fat < 0 || prot + carb + fat > 101) return null;
  const brand = (p.brands ?? '').split(',')[0].trim();
  const tags = [...new Set((p.allergens_tags ?? []).map((t) => ALLERGEN_MAP[t]).filter((t): t is Avoid => !!t))];
  const serving = n(p.serving_quantity);
  const fiber = n(nu['fiber_100g']);
  const food: Food = {
    id: `off:${p.code ?? name}`,
    n: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name,
    k: r1(k), p: r1(prot), c: r1(carb), f: r1(fat),
    source: 'off',
    ml: isLiquidProduct(p, name),
  };
  if (fiber >= 0 && fiber <= 60) food.fi = r1(fiber);
  if (tags.length) food.tags = tags;
  if (Number.isFinite(serving) && serving >= 5 && serving <= 1000) food.u = ['porción', 'porciones', Math.round(serving)];
  if (typeof p.image_front_small_url === 'string' && p.image_front_small_url.startsWith('https://')) food.img = p.image_front_small_url;
  return food;
}

export interface OffQuery { text?: string; category?: string | null; brand?: string | null; page?: number; country?: string }
export interface OffPage { foods: Food[]; page: number; hasMore: boolean }

/**
 * URL de búsqueda: productos del país elegido, los más escaneados primero, con texto, categoría y marca opcionales.
 * La API v2 es la recomendada, pero ignora el texto libre; para eso solo sirve el buscador antiguo (cgi).
 */
export function buildSearchUrl(q: OffQuery): string {
  const text = q.text?.trim();
  const country = q.country ?? COUNTRY;
  const brand = q.brand ? brandTag(q.brand) : '';
  const p = new URLSearchParams({ page_size: String(PAGE_SIZE), page: String(q.page ?? 1), sort_by: 'unique_scans_n', fields: FIELDS });
  if (!text) {
    p.set('countries_tags', `en:${brandTag(country)}`);
    if (q.category) p.set('categories_tags', `en:${brandTag(q.category)}`);
    if (brand) p.set('brands_tags', brand);
    return `${BASE}/api/v2/search?${p.toString()}`;
  }
  p.set('action', 'process'); p.set('json', '1'); p.set('search_terms', text); p.set('search_simple', '1');
  const tags: [string, string][] = [['countries', country]];
  if (q.category) tags.push(['categories', q.category]);
  if (brand) tags.push(['brands', brand]);
  tags.forEach(([type, value], i) => { p.set(`tagtype_${i}`, type); p.set(`tag_contains_${i}`, 'contains'); p.set(`tag_${i}`, value); });
  return `${BASE}/cgi/search.pl?${p.toString()}`;
}

/** Open Food Facts responde 503/429 a ratos cuando está cargado: esperas (ms) antes de cada reintento. */
const RETRY_MS = [700, 1800];

async function fetchOff(url: string, signal?: AbortSignal): Promise<Response> {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { headers: HEADERS, signal });
    if ((res.status !== 503 && res.status !== 429) || i >= RETRY_MS.length) return res;
    await new Promise((ok) => setTimeout(ok, RETRY_MS[i]));
    if (signal?.aborted) throw new Error('Búsqueda cancelada');
  }
}

async function fetchRaw(url: string, signal?: AbortSignal): Promise<OffProduct[]> {
  const res = await fetchOff(url, signal);
  if (!res.ok) throw new Error(`Open Food Facts: ${res.status}`);
  const json = (await res.json()) as { products?: OffProduct[] };
  return json.products ?? [];
}

/**
 * Productos del supermercado (catálogo del país elegido). Descarta los que no traen datos nutricionales completos.
 * Si lo escrito en el buscador es una marca (p. ej. "soprole"), sus productos van primero: la búsqueda de texto de
 * Open Food Facts por sí sola no siempre los encuentra.
 */
export async function browseOff(q: OffQuery, signal?: AbortSignal): Promise<OffPage> {
  const text = q.text?.trim();
  const asBrand = text && !q.brand && brandTag(text) ? fetchRaw(buildSearchUrl({ ...q, text: undefined, brand: text }), signal) : Promise.resolve<OffProduct[]>([]);
  const [main, brand] = await Promise.allSettled([fetchRaw(buildSearchUrl(q), signal), asBrand]);
  const lists = [brand, main].map((r) => (r.status === 'fulfilled' ? r.value : []));
  if (main.status === 'rejected' && !lists[0].length) throw main.reason;
  const seen = new Set<string>();
  const foods = lists.flat().map(parseProduct).filter((f): f is Food => !!f && !seen.has(f.id) && !!seen.add(f.id));
  return { foods, page: q.page ?? 1, hasMore: lists.some((l) => l.length >= PAGE_SIZE) };
}

export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<Food | null> {
  const res = await fetchOff(`${BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, signal);
  if (!res.ok) throw new Error(`Open Food Facts: ${res.status}`);
  const json = (await res.json()) as { status?: number; product?: OffProduct };
  if (json.status !== 1 || !json.product) return null;
  return parseProduct({ ...json.product, code });
}

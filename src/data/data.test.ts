import { afterEach, describe, expect, it, vi } from 'vitest';
import { asAiError, NO_CREDIT, sanitize, SERVER_PAUSED } from './ai';
import { MARKET, MARKET_BRANDS, searchMarket } from './market';
import { brandTag, browseOff, buildSearchUrl, parseProduct } from './openfoodfacts';
import { mergeRemote } from '@/domain/sync';
import { emptyDay, foodConflicts } from '@/domain/nutrition';
import type { AppState } from '@/domain/types';

const base = (): AppState => ({ profile: null, targets: null, log: {}, weights: [], custom: [], week: null, meals: [], measures: [], fast: null, supps: [], resetAt: 0, u: 0 });

describe('Open Food Facts', () => {
  it('convierte un producto con nutrientes por 100 g', () => {
    const f = parseProduct({ code: '123', product_name: 'Galletas', brands: 'Marca, Otra', nutriments: { 'energy-kcal_100g': 450, proteins_100g: 6, carbohydrates_100g: 70, fat_100g: 16 } });
    expect(f).toMatchObject({ id: 'off:123', n: 'Galletas (Marca)', k: 450, source: 'off' });
  });
  it('descarta productos incompletos o imposibles', () => {
    expect(parseProduct({ product_name: 'X', nutriments: { 'energy-kcal_100g': 100 } })).toBeNull();
    expect(parseProduct({ product_name: 'X', nutriments: { 'energy-kcal_100g': 100, proteins_100g: 80, carbohydrates_100g: 80, fat_100g: 10 } })).toBeNull();
  });
});

describe('Supermercado (Open Food Facts por país)', () => {
  const nu = { 'energy-kcal_100g': 60, proteins_100g: 3.2, carbohydrates_100g: 4.8, fat_100g: 3.3 };
  afterEach(() => vi.unstubAllGlobals());

  it('la URL filtra por Chile, ordena por popularidad y suma categoría y texto', () => {
    const u = new URL(buildSearchUrl({ text: 'leche', category: 'dairies', page: 2 }));
    expect(u.hostname).toBe('world.openfoodfacts.org');
    const q = u.searchParams;
    expect(q.get('tagtype_0')).toBe('countries'); expect(q.get('tag_0')).toBe('chile');
    expect(q.get('tagtype_1')).toBe('categories'); expect(q.get('tag_1')).toBe('dairies');
    expect(q.get('search_terms')).toBe('leche'); expect(q.get('page')).toBe('2'); expect(q.get('sort_by')).toBe('unique_scans_n');
  });
  it('filtra por marca con la etiqueta de Open Food Facts', () => {
    expect(brandTag('Nestlé')).toBe('nestle');
    expect(brandTag(' Cuisine & Co ')).toBe('cuisine-co');
    expect(brandTag('Coca-Cola')).toBe('coca-cola');
    expect(brandTag('  ')).toBe('');
    const u = new URL(buildSearchUrl({ category: 'breakfast cereals', brand: 'Nestlé' }));
    expect(u.pathname).toBe('/api/v2/search');
    expect(u.searchParams.get('brands_tags')).toBe('nestle'); expect(u.searchParams.get('categories_tags')).toBe('en:breakfast-cereals');
    expect(new URL(buildSearchUrl({ brand: '  ' })).searchParams.has('brands_tags')).toBe(false);
    const t = new URL(buildSearchUrl({ text: 'leche', brand: 'Nestlé' })).searchParams;
    expect(t.get('tagtype_1')).toBe('brands'); expect(t.get('tag_1')).toBe('nestle');
  });
  it('sin texto ni categoría solo filtra por país', () => {
    const q = new URL(buildSearchUrl({})).searchParams;
    expect(q.get('countries_tags')).toBe('en:chile'); expect(q.has('categories_tags')).toBe(false); expect(q.has('search_terms')).toBe(false);
  });
  it('traduce alérgenos, porción e imagen', () => {
    const f = parseProduct({ code: '9', product_name: 'Leche', brands: 'Soprole', nutriments: nu, allergens_tags: ['en:milk', 'en:gluten', 'en:sulphur-dioxide-and-sulphites'], serving_quantity: '200', image_front_small_url: 'https://images.openfoodfacts.org/x.jpg' })!;
    expect(f.tags).toEqual(['lactosa', 'gluten']);
    expect(f.u).toEqual(['porción', 'porciones', 200]);
    expect(f.img).toMatch(/^https:/);
    expect(foodConflicts(f, ['lactosa', 'huevo'])).toEqual(['lactosa']);
  });
  it('ignora imágenes no https', () => {
    expect(parseProduct({ code: '1', product_name: 'A', nutriments: nu, image_front_small_url: 'http://x/y.jpg' })?.img).toBeUndefined();
  });
  it('browseOff descarta productos incompletos y duplicados y calcula hasMore', async () => {
    const products = Array.from({ length: 24 }, (_, i) => (i === 0 ? { code: '1', product_name: 'Sin datos' } : { code: String(i % 3 === 0 ? 3 : i), product_name: `P${i}`, nutriments: nu }));
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ products }) })));
    const r = await browseOff({ category: 'dairies' });
    expect(r.hasMore).toBe(true);
    expect(r.foods.every((f) => f.source === 'off')).toBe(true);
    expect(new Set(r.foods.map((f) => f.id)).size).toBe(r.foods.length);
    expect(r.foods.find((f) => f.n === 'Sin datos')).toBeUndefined();
  });
  it('si lo escrito es una marca, sus productos van primero', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const q = new URL(url).searchParams;
      const products = q.has('brands_tags')
        ? [{ code: '1', product_name: 'Leche', brands: 'Soprole', nutriments: nu }]
        : [{ code: '2', product_name: 'Otra cosa', brands: 'Otra', nutriments: nu }];
      return { ok: true, json: async () => ({ products }) };
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await browseOff({ text: 'Soprole' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(r.foods.map((f) => f.id)).toEqual(['off:1', 'off:2']);
  });
  it('browseOff sigue si falla una de las dos consultas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (new URL(url).searchParams.has('brands_tags') ? { ok: false, status: 500 } : { ok: true, json: async () => ({ products: [{ code: '2', product_name: 'X', nutriments: nu }] }) })));
    expect((await browseOff({ text: 'soprole' })).foods).toHaveLength(1);
  });
  it('browseOff falla con error HTTP', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500 })));
    await expect(browseOff({})).rejects.toThrow('500');
  });
  it('reintenta cuando Open Food Facts está saturado (503) y se rinde al tercer intento', async () => {
    vi.useFakeTimers();
    try {
      const ok = { ok: true, status: 200, json: async () => ({ products: [{ code: '2', product_name: 'X', nutriments: nu }] }) };
      const once = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValue(ok);
      vi.stubGlobal('fetch', once);
      const p = browseOff({}); await vi.runAllTimersAsync();
      expect((await p).foods).toHaveLength(1); expect(once).toHaveBeenCalledTimes(2);
      const never = vi.fn(async () => ({ ok: false, status: 503 }));
      vi.stubGlobal('fetch', never);
      const q = expect(browseOff({})).rejects.toThrow('503'); await vi.runAllTimersAsync(); await q;
      expect(never).toHaveBeenCalledTimes(3);
    } finally { vi.useRealTimers(); }
  });
});

describe('Catálogo de marcas incluido', () => {
  it('tiene datos válidos y ids únicos', () => {
    expect(MARKET.length).toBeGreaterThan(60);
    expect(new Set(MARKET.map((m) => m.id)).size).toBe(MARKET.length);
    for (const m of MARKET) {
      expect(m.k).toBeGreaterThanOrEqual(0); expect(m.k).toBeLessThanOrEqual(950);
      expect(m.p + m.c + m.f).toBeLessThanOrEqual(101);
      expect(m.source).toBe('ref');
    }
  });
  it('filtra por marca sin importar tildes ni mayúsculas', () => {
    expect(searchMarket({ brand: 'NESTLE' }).every((m) => m.brand === 'Nestlé')).toBe(true);
    expect(searchMarket({ brand: 'nestlé' }).length).toBeGreaterThan(3);
    expect(MARKET_BRANDS).toContain('Lucchetti');
  });
  it('busca por nombre o por marca y combina con categoría', () => {
    expect(searchMarket({ text: 'lucchetti' }).length).toBeGreaterThan(1);
    expect(searchMarket({ text: 'leche soprole' }).every((m) => m.brand === 'Soprole' && m.n.toLowerCase().includes('leche'))).toBe(true);
    expect(searchMarket({ category: 'pastas' }).every((m) => m.cat === 'pastas')).toBe(true);
    expect(searchMarket({ text: 'zzzz' })).toEqual([]);
  });
});

describe('IA: sanitize', () => {
  it('filtra valores no numéricos o fuera de rango', () => {
    const out = sanitize([{ n: 'Huevo', g: 100, k: 150, p: 12, c: 1, f: 10 }, { n: '', g: 1, k: 1, p: 1, c: 1, f: 1 }, { n: 'Raro', g: 'x', k: 1, p: 1, c: 1, f: 1 }, { n: 'Enorme', g: 100, k: 99999, p: 1, c: 1, f: 1 }]);
    expect(out.map((x) => x.n)).toEqual(['Huevo']);
    expect(sanitize('no es un arreglo')).toEqual([]);
  });
});

describe('sincronización', () => {
  it('gana el cambio más reciente por día', () => {
    const local = base(); const a = { ...emptyDay(), u: 10, water: 1 }; local.log['2026-01-01'] = a;
    const merged = mergeRemote(local, null, { '2026-01-01': { ...emptyDay(), u: 20, water: 5 }, '2026-01-02': { ...emptyDay(), u: 5, water: 2 } });
    expect(merged.log['2026-01-01'].water).toBe(5);
    expect(merged.log['2026-01-02'].water).toBe(2);
    const keep = mergeRemote(local, null, { '2026-01-01': { ...emptyDay(), u: 3, water: 9 } });
    expect(keep.log['2026-01-01'].water).toBe(1);
  });
  it('un borrado total (resetAt) descarta días anteriores', () => {
    const local = { ...base(), resetAt: 100 };
    const merged = mergeRemote(local, null, { '2026-01-01': { ...emptyDay(), u: 50 }, '2026-01-02': { ...emptyDay(), u: 150 } });
    expect(Object.keys(merged.log)).toEqual(['2026-01-02']);
  });
  it('adopta el perfil remoto si es más nuevo', () => {
    const remote = { ...base(), u: 9, profile: { name: 'A' } as never, targets: null, week: null };
    expect(mergeRemote(base(), remote, {}).profile?.name).toBe('A');
    expect(mergeRemote({ ...base(), u: 99, profile: { name: 'L' } as never }, remote, {}).profile?.name).toBe('L');
  });
});

describe('errores de la IA', () => {
  it('no confunde el servidor en pausa con la clave de Claude sin saldo', async () => {
    const e = (body: object) => asAiError({ context: new Response(JSON.stringify(body), { status: 402 }) });
    expect((await e({ message: 'Service for this project is restricted due to the following violations: exceed_egress_quota.' })).message).toBe(SERVER_PAUSED);
    expect((await e({ error: 'ai-no-credit' })).message).toBe(NO_CREDIT);
  });
});

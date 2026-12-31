import { describe, expect, it } from 'vitest';
import { MARKET } from '@/data/market';
import { parseProduct } from '@/data/openfoodfacts';
import { parseLabel, sanitize } from '@/data/ai';
import { FOODS } from './foods.data';
import { isLiquid, liquidName, measure } from './liquids';
import { amountLabel, defaultPortion, entryOf, foodOfEntry } from './nutrition';

describe('líquidos en ml', () => {
  it('reconoce los líquidos por el nombre', () => {
    for (const n of ['Café negro', 'Café con leche', 'Un vaso de leche', '2 tazas de té', 'Taza grande de café', '350 ml de Coca-Cola', 'Lata de Pepsi', 'Coca-Cola Zero', 'Jugo de naranja', 'Néctar Watts durazno', 'Cappuccino', 'Capuchino', 'Mocaccino', 'Agua mineral', 'Cerveza', 'Vino tinto', 'Batido de proteína', 'Sopa de pollo', 'Bebida de almendras', 'Yoghurt para beber', 'Té helado'])
      expect(liquidName(n), n).toBe(true);
  });
  it('no confunde alimentos que solo llevan un líquido o suenan parecido', () => {
    for (const n of ['Aguacate', 'Helado de café', 'Arroz con leche', 'Chocolate con leche', 'Leche condensada', 'Leche en polvo', 'Leche asada', 'Café instantáneo', 'Café molido', 'Galletas de soda', 'Pan con té', 'Sopaipilla', 'Papas cocidas', 'Pepino', 'Colaciones', 'Yoghurt batido frutilla', 'Atún en agua', 'Jamón de pavo', 'Chicharrones', 'Torta de vino', 'Leche con cereal'])
      expect(liquidName(n), n).toBe(false);
  });
  it('clasifica los alimentos incluidos', () => {
    expect(Object.values(FOODS).filter(isLiquid).map((f) => f.id).sort()).toEqual(['aceite', 'americano', 'cafe', 'cafedescaf', 'cafehelado', 'cafeirlandes', 'cafeleche', 'cafevienes', 'cappuccino', 'caramelmac', 'cerveza', 'coldbrew', 'cortado', 'espresso', 'espressodoble', 'flatwhite', 'frappe', 'gaseosa', 'jugomanzana', 'jugonaranja', 'kefir', 'latte', 'lattealm', 'latteavena', 'lattedesc', 'lattevainilla', 'leche', 'lechealm', 'lechedesc', 'lechesoya', 'macchiato', 'mocaccino', 'ristretto', 'salsasoya', 'sopapollo', 'te', 'vino']);
    expect(MARKET.filter(isLiquid).map((f) => f.n)).toMatchInlineSnapshot(`
      [
        "Leche entera (Soprole)",
        "Leche semidescremada (Soprole)",
        "Leche descremada (Soprole)",
        "Leche con chocolate (Soprole)",
        "Leche entera (Colun)",
        "Leche semidescremada (Colun)",
        "Leche descremada (Colun)",
        "Leche entera (Loncoleche)",
        "Leche descremada (Loncoleche)",
        "Leche sin lactosa semidescremada (Calo)",
        "Coca-Cola (Coca-Cola)",
        "Coca-Cola Zero (Coca-Cola)",
        "Fanta (Coca-Cola)",
        "Sprite (Coca-Cola)",
        "Pepsi (Pepsi)",
        "Néctar de durazno (Watts)",
        "Jugo de naranja (Watts)",
        "Agua mineral con gas (Cachantun)",
        "Aceite de maravilla (Belmont)",
        "Aceite de oliva (Belmont)",
      ]
    `);
  });
  it('muestra ml en la porción, en lo anotado y al reconstruirlo', () => {
    expect(defaultPortion(FOODS.cafe)).toEqual({ g: 240, label: '240 ml' });
    expect(defaultPortion({ n: 'Limonada' })).toEqual({ g: 200, label: '200 ml' });
    expect(defaultPortion(FOODS.huevo).label).toBe('1 huevo');
    expect(amountLabel(entryOf(FOODS.cafe, 240), FOODS.cafe.u)).toBe('240 ml');
    const frappe = entryOf({ id: 'custom:1', n: 'Frozen de la casa', k: 50, p: 0, c: 12, f: 0, ml: true }, 300);
    expect(amountLabel(frappe)).toBe('300 ml');
    expect(isLiquid(foodOfEntry(frappe))).toBe(true);
    expect(amountLabel({ n: 'Leche especial', g: 30, ml: false })).toBe('30 g');
    expect([measure(1500, true, true), measure(1200, false, true)]).toEqual(['1,5 L', '1,2 kg']);
  });
  it('usa lo que dice el envase o la categoría en productos de supermercado', () => {
    const f = (o: object) => parseProduct({ code: '1', nutriments: { 'energy-kcal_100g': 40, proteins_100g: 1, carbohydrates_100g: 9, fat_100g: 0 }, ...o })!.ml;
    expect(f({ product_name: 'Andina del Valle', quantity: '1,5 L' })).toBe(true);
    expect(f({ product_name: 'Zero lima', categories_tags: ['en:beverages'] })).toBe(true);
    expect(f({ product_name: 'Coca Cola sin azucar', quantity: '3000 g' })).toBe(true);
    expect(f({ product_name: 'Leche entera', quantity: '800 g' })).toBe(false);
    expect(f({ product_name: 'Helado de vainilla', quantity: '1 L' })).toBe(false);
    expect(f({ product_name: 'Cacao en polvo', categories_tags: ['en:beverages'] })).toBe(false);
    expect(f({ product_name: 'Galletas', quantity: '120 g' })).toBe(false);
  });
  it('respeta lo que indica la IA y reconoce el nombre si no lo indica', () => {
    const x = { g: 250, k: 10, p: 0, c: 0, f: 0 };
    expect(sanitize([{ n: 'Frozen', ml: true, ...x }, { n: 'Café', ...x }, { n: 'Pan', ml: false, ...x }]).map((i) => i.ml)).toEqual([true, true, false]);
    expect(parseLabel({ ok: true, n: 'Score', ml: true, k: 1, p: 0, c: 0, f: 0, fi: 0 })?.ml).toBe(true);
  });
});

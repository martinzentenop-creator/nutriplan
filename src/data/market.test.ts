import { describe, expect, it } from 'vitest';
import { brandImage, imageOf, MARKET } from './market';
import images from './marketImages.json';

const img = (id: string) => MARKET.find((m) => m.id === id)?.img;

describe('fotos de productos', () => {
  it('cada foto corresponde a un producto del catálogo', () => {
    const ids = new Set(MARKET.map((m) => m.id));
    expect(Object.keys(images).filter((id) => !ids.has(id))).toEqual([]);
    for (const url of Object.values(images)) expect(url).toMatch(/^https:\/\/images\.openfoodfacts\.org\//);
  });
  it('reconoce la marca en un texto libre', () => {
    expect(brandImage('Yoghurt Soprole frutilla')).toBe(img('ref:soprole-yoghurt-batido-frutilla'));
    expect(brandImage('un bol de zucaritas con leche')).toBe(img('ref:kellogg-s-zucaritas'));
    expect(brandImage('Coca-Cola')).toBe(img('ref:coca-cola-coca-cola'));
    expect(brandImage('Coca Cola Zero 350 ml')).toBe(img('ref:coca-cola-coca-cola-zero'));
    expect(brandImage('galletas oreo')).toBe(img('ref:oreo-oreo-original'));
    expect(brandImage('Doritos')).toBe(img('ref:doritos-nachos-queso'));
  });
  it('no inventa: sin marca, o con otro producto de la marca, no hay foto', () => {
    expect(brandImage('Leche entera')).toBeUndefined();
    expect(brandImage('Pollo con arroz')).toBeUndefined();
    expect(brandImage('Manjar Soprole')).toBeUndefined();
    expect(imageOf({ id: 'ref:soprole-queso-mozzarella', n: 'Queso mozzarella (Soprole)' })).toBeUndefined();
  });
});

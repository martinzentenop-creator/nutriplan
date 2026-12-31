import type { Entry, Food } from './types';

/** Lo que se bebe o se sirve líquido. Se mira cómo empieza el nombre: "café con leche" lo es, "helado de café" no. */
const LIQUID = new RegExp('^(?:' + [
  'aguas?', 'leches?', 'cafe', 'cafecito', 'nescafe', 'cortado', 'capp?ucc?h?ino', 'latte', 'espresso', 'expresso', 'ristretto', 'cold brew', 'caramel macchiato', 'americano', 'moca', 'mocha', 'moc+ac+ino', 'macchiato', 'frap+e', 'frap+uc+ino', 'chai', 'matcha', 'flat white',
  'te', 'mate', 'infusion', 'aguita', 'jugos?', 'zumos?', 'nectar', 'limonada', 'naranjada', 'horchata', 'bebidas?', 'gaseosas?', 'refrescos?', 'soda', 'tonica', 'ginger ale', 'kombucha', 'kefir',
  'coca', 'coca ?cola', 'cola', 'pepsi', 'fanta', 'sprite', 'bilz', 'pap', 'kem', 'crush', 'canada dry', 'schweppes', '7 ?up', 'red ?bull', 'monster', 'gatorade', 'powerade', 'cachantun', 'isotonica', 'energetica',
  'cervezas?', 'schop', 'michelada', 'vino', 'espumante', 'champana', 'champagne', 'sidra', 'chicha', 'pisco', 'piscola', 'ron', 'ronc?ola', 'whisky', 'vodka', 'gin', 'tequila', 'licor', 'trago', 'terremoto', 'sangria', 'mojito', 'navegado', 'aperol', 'malta',
  'batido', 'licuado', 'smoothie', 'milkshake', 'malteada', 'chocolate caliente', 'chocolatada',
  'sopa', 'caldo', 'consome', 'gazpacho', 'crema de (?:zapallo|verduras?|esparragos?|champinon(?:es)?|tomate|choclo|zanahoria|espinacas?|leche)', 'crema liquida',
  'yogh?u?rt? (?:bebible|para beber|liquido)', 'yogur (?:bebible|para beber|liquido)', 'aceites?', 'vinagre', 'salsa de soya',
].join('|') + ')\\b');
/** Se llaman como un líquido, pero se compran o se comen de otra forma. */
const NOT = /\b(?:polvo|instantane[oa]|soluble|liofilizad[oa]|molido|granos?|capsulas?|sobres?|bolsitas?|hojas|deshidratad[oa]|condensada|asada|nevada|cereal(?:es)?|helado de|mousse|mayonesa)\b/;
const SERVED = /^(?:(?:\d+(?:[.,/]\d+)?|una?|medi[oa]|dos|tres) )*(?:\d* ?(?:ml|cc|l|lt|litros?) (?:de )?|(?:vaso|vasito|taza|tacita|tazon|lata|botella|botellita|botellin|copa|jarr[oa]|mug|caja|cajita|shot)s? (?:(?:grande|chic[oa]|median[oa])s? )?de )?/;

/** ¿El nombre es de un líquido? */
export function liquidName(name: string): boolean {
  const t = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.,/]+/g, ' ').trim();
  return LIQUID.test(t.replace(SERVED, '')) && !NOT.test(t);
}

/** Los líquidos se miden en ml. Manda lo que se sabe del producto y, si no se sabe, su nombre. */
export const isLiquid = (x: Pick<Food | Entry, 'n' | 'ml'>): boolean => x.ml ?? liquidName(x.n);

/** "250 ml" o "80 g"; para listas de compras, "1,5 L" o "1,2 kg". */
export function measure(q: number, ml: boolean, big = false): string {
  if (big && q >= 1000) return `${(q / 1000).toLocaleString('es', { maximumFractionDigits: 1 })} ${ml ? 'L' : 'kg'}`;
  return `${(ml ? Math.round(q) : q).toLocaleString('es')} ${ml ? 'ml' : 'g'}`;
}

import { normText } from './nutrition';

/**
 * Ilustración que le corresponde a un alimento según su nombre. Gana la palabra que aparece primero
 * ("pollo con arroz" → pollo); si empatan, la regla que está más arriba, por eso van antes las más específicas.
 */
const RULES: [string, string][] = [
  // Preparaciones y nombres compuestos
  ['zapallos? italianos?', 'cucumber'],
  ['semillas? de (zapallo|girasol|maravilla)', 'sunflower'],
  ['papas? fritas?|papas? duquesa|chifles', 'french_fries'], ['arroz con leche|semola con leche|flan|leche asada|postre|gelatina', 'custard'],
  ['salsa de soya|vinagre|alino', 'jar'], ['salsa de tomate|pebre', 'tomato'], ['tortilla de (huevos?|papas?)|omelet\\w*', 'cooking'],
  ['huevos? (revueltos?|fritos?)|paila', 'cooking'], ['pan con palta|tostadas? con palta|tostadas? de maiz con palta|guacamole', 'avocado'],
  ['pan (pita|arabe)|pita|tortillas? de harina|hallulla|dobladita|churrasca|arepas?', 'flatbread'], ['pan (frances|batido)|marraqueta|baguette', 'baguette_bread'],
  ['pan (de )?(hot ?dog|completo)|completo|italiano|hot ?dog|salchichas?|vienesas?|chorizo|longaniza|choripan', 'hot_dog'],
  ['pan (de )?hamburguesa|hamburguesa\\w*|cheeseburger|big mac', 'hamburger'], ['mantequilla de mani|mani|cacahuetes?', 'peanuts'],
  ['crema de avellanas|chocolates?|cacao|nutella|sahne|bon o bon|brownie|triton', 'chocolate_bar'], ['chocolate con leche|leche con chocolate|chocolatada|leche (sabor|con sabor) \\w+', 'beverage_box'],
  ['cafe\\w*|cap+uc+h?ino|latte|moc+a|moca?c+h?ino|espresso|expresso|ristretto|americano|macchiato|flat white|frappe|cold brew|cortado|te con leche', 'hot_beverage'], ['te|mate|infusion|agua de hierbas', 'teacup_without_handle'],
  ['leche condensada', 'jar'], ['leches?|kefir|batido|proteina|whey|licuado', 'glass_of_milk'],
  ['yogh?urt?\\w*|yogur\\w*|avena|granola|cereal\\w*|corn ?flakes|muesli|chocapic|zucaritas|fitness|special k|polenta|semillas? de chia|chia|linaza|bowl', 'bowl_with_spoon'],
  ['palomitas|cabritas|pop ?corn', 'popcorn'], ['barra (de )?(cereal|proteina)\\w*|galletas?|oreo|alfajor\\w*|cookies?', 'cookie'],
  ['queso crema|mantequilla|margarina', 'butter'], ['quesos?|quesillo|mozzarella|parmesano|requeson|ricotta|cottage|gauda|ranco|tofu', 'cheese_wedge'],
  ['quesadillas?|tacos?|nachos?|doritos', 'taco'], ['burritos?|wraps?|fajitas?', 'burrito'], ['shawarma|kebab|gyros?|falafel', 'stuffed_flatbread'],
  ['tamal\\w*|humitas?', 'tamale'], ['empanad\\w*|sopaipillas?|gyozas?', 'dumpling'], ['pizzas?', 'pizza'], ['sushi|rolls?|ceviche', 'sushi'],
  ['sandwich\\w*|sanguche|barros (luco|jarpa)|chacarero|ave (mayo|palta)', 'sandwich'], ['ramen|fideos chinos|chapsui', 'steaming_bowl'],
  ['pastel de choclo|charquican|guisos?|estofado|carbonada|cazuela|sopas?|consome|cremas? de|porotos con riendas', 'pot_of_food'],
  ['paella|salteado|lomo saltado|tofu salteado', 'shallow_pan_of_food'],
  // Carnes, huevos y mar
  ['jamon\\w*|tocino|bacon|salame|mortadela|prosciutto', 'bacon'], ['nuggets?|alitas?|pollo\\w*|pechugas?|truto|muslo|pavo|milanesa|escalopa', 'poultry_leg'],
  ['costill\\w*|asado de tira|cordero', 'meat_on_bone'], ['carnes?|bistec|lomo|vacuno|cerdo|higado|asado|churrasco|posta|filete|molida|albondigas?|chuletas?', 'cut_of_meat'],
  ['camaron\\w*|mariscos?|langostinos?', 'shrimp'], ['pescados?|salmon|atun|merluza|reineta|jurel|sardinas?|trucha|tilapia', 'fish'], ['huevos?|claras?', 'egg'],
  // Granos y legumbres
  ['arroz|cuscus|quinua|quinoa|mote|risotto', 'cooked_rice'], ['fideos?|pastas?|spaghetti|espagueti|tallarin\\w*|corbatas?|noquis?|lasana|ravioles?|macarrones', 'spaghetti'],
  ['porotos?|frijol\\w*|lentejas?|garbanzos?|hummus|legumbres?', 'beans'], ['arvejas|edamame|habas|vainitas|porotos verdes|guisantes', 'pea_pod'], ['tortillas?|choclo|maiz', 'ear_of_corn'],
  ['pan(es|cito)?|tostadas?|molde', 'bread'], ['croissant|medialuna', 'croissant'], ['panqueques?|pancakes?|waffles?', 'pancakes'],
  ['queques?|kuchen|tortas?|pastel|cheesecake|muffins?', 'shortcake'], ['donas?|donuts?|berlin\\w*', 'doughnut'], ['helados?', 'ice_cream'],
  // Verduras
  ['ensaladas?|betarragas?|remolacha|verduras?|vegetales', 'green_salad'], ['paltas?|aguacate', 'avocado'], ['camote|batata|zapallo|calabaza', 'roasted_sweet_potato'], ['papas?|pure|yuca', 'potato'],
  ['tomates?', 'tomato'], ['lechuga|esparragos?|espinacas?|acelga|repollo|kale|rucula|apio', 'leafy_green'], ['zanahorias?', 'carrot'], ['pepinos?|pepinillos?|zapallitos?|zucchini', 'cucumber'],
  ['brocoli|coliflor', 'broccoli'], ['pimenton|pimientos?|morron', 'bell_pepper'], ['cebollas?', 'onion'], ['ajo', 'garlic'], ['champinon\\w*|setas|callampas', 'mushroom'], ['berenjenas?', 'eggplant'], ['aceitunas?|aceite de oliva', 'olive'],
  // Frutas y frutos secos
  ['platanos?|bananas?|banano', 'banana'], ['manzanas?', 'red_apple'], ['jugos? de naranja|naranjas?|mandarinas?|clementinas?', 'tangerine'], ['frutillas?|fresas?|frambuesas?', 'strawberry'],
  ['mangos?|papayas?|maracuya', 'mango'], ['uvas?|pasas', 'grapes'], ['pina|ananas', 'pineapple'], ['sandia', 'watermelon'], ['melon|chirimoya', 'melon'], ['kiwis?', 'kiwi_fruit'], ['peras?', 'pear'],
  ['duraznos?|damascos?|nectarin\\w*|melocoton', 'peach'], ['arandanos?|moras?', 'blueberries'], ['cerezas?|guindas?', 'cherries'], ['limon(es)?', 'lemon'], ['coco', 'coconut'], ['frutas?', 'red_apple'],
  ['almendras?|nuez|nueces|castanas?|caju|pistachos?|avellanas?|frutos secos|datiles?|mix', 'chestnut'], ['girasol|maravilla|pepitas', 'sunflower'],
  // Dulces, salsas y bebidas
  ['miel', 'honey_pot'], ['manjar|dulce de leche|mermelada|mayonesa|ketchup|mostaza|azucar|stevia|endulzante|salsas?|aceites?|aderezo', 'jar'],
  ['jugos?|nectar|zumo', 'beverage_box'], ['bebidas?|gaseosas?|coca|cola|pepsi|fanta|sprite|refresco|red bull|energetica|isotonica|gatorade|powerade', 'cup_with_straw'],
  ['cervezas?|schop', 'beer_mug'], ['vinos?|espumante|pisco|piscola|terremoto|trago|ron|whisky', 'wine_glass'], ['agua|mineral', 'droplet'], ['conservas?|lata', 'canned_food'],
];
const COMPILED = RULES.map(([re, key]) => [new RegExp(`\\b(?:${re})\\b`), key] as const);

export const DEFAULT_PICTURE = 'fork_and_knife_with_plate';
export function pictureFor(name: string): string {
  const t = normText(name);
  let best = DEFAULT_PICTURE, at = Infinity;
  for (const [re, key] of COMPILED) {
    const i = t.search(re);
    if (i >= 0 && i < at) { at = i; best = key; }
  }
  return best;
}
export const PICTURE_KEYS = [...new Set([DEFAULT_PICTURE, ...RULES.map((r) => r[1])])].sort();

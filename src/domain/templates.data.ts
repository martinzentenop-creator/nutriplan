import type { MealKey } from './types';

export interface Template { n: string; veg?: 1; i: [string, number][] }

export const TEMPLATES: Record<MealKey, Template[]> = {
  desayuno: [
    {"n": "Avena con banana y mantequilla de maní", "veg": 1, "i": [["avena", 50], ["lechedesc", 200], ["banana", 100], ["mantmani", 15]]},
    {"n": "Huevos revueltos con pan integral y palta", "veg": 1, "i": [["huevo", 150], ["panint", 60], ["palta", 50]]},
    {"n": "Yogur griego con granola y fresas", "veg": 1, "i": [["yogurgriego", 200], ["granola", 40], ["fresas", 100]]},
    {"n": "Tortillas de maíz con huevo y queso", "veg": 1, "i": [["tortilla", 60], ["huevo", 100], ["quesofresco", 30], ["tomate", 50]]},
    {"n": "Batido proteico de banana y avena", "veg": 1, "i": [["lechedesc", 250], ["whey", 30], ["banana", 100], ["avena", 30]]},
    {"n": "Pan integral con pavo, queso y tomate", "i": [["panint", 70], ["jamonpavo", 50], ["quesofresco", 30], ["tomate", 60]]},
    {"n": "Tortillas de maíz con frijoles y palta", "veg": 1, "i": [["tortilla", 90], ["frijoles", 120], ["palta", 50], ["tomate", 50]]},
    {"n": "Bowl de frutas con chía y semillas de girasol", "veg": 1, "i": [["papaya", 150], ["banana", 100], ["fresas", 100], ["chia", 15], ["girasol", 15]]},
    {"n": "Camote con pollo desmenuzado y palta", "i": [["camote", 150], ["pollo", 100], ["palta", 50]]},
    {"n": "Pan con palta y tomate", "veg": 1, "i": [["panint", 70], ["palta", 60], ["tomate", 60], ["quesofresco", 30]]},
  ],
  almuerzo: [
    {"n": "Pollo a la plancha con arroz y ensalada", "i": [["pollo", 150], ["arroz", 150], ["ensalada", 120], ["aceite", 8]]},
    {"n": "Bistec con papa y brócoli", "i": [["bistec", 140], ["papa", 200], ["brocoli", 100], ["aceite", 5]]},
    {"n": "Lentejas con arroz, huevo y ensalada", "veg": 1, "i": [["lentejas", 200], ["arroz", 120], ["huevo", 50], ["ensalada", 100], ["aceite", 5]]},
    {"n": "Salmón con quinua y espinaca", "i": [["salmon", 130], ["quinua", 150], ["espinaca", 80], ["tomate", 50]]},
    {"n": "Pasta con atún y tomate", "i": [["pasta", 180], ["atun", 100], ["tomate", 100], ["aceite", 8]]},
    {"n": "Bowl de garbanzos, quinua y palta", "veg": 1, "i": [["garbanzos", 150], ["quinua", 120], ["palta", 50], ["ensalada", 100], ["aceite", 5]]},
    {"n": "Tofu salteado con arroz integral", "veg": 1, "i": [["tofu", 150], ["arrozint", 150], ["brocoli", 100], ["aceite", 8]]},
    {"n": "Carne molida con camote y ensalada", "i": [["carnemol", 130], ["camote", 200], ["ensalada", 100], ["aceite", 5]]},
    {"n": "Pollo con papa y ensalada", "i": [["pollo", 150], ["papa", 220], ["ensalada", 120], ["aceite", 8]]},
    {"n": "Lentejas con arroz y ensalada", "veg": 1, "i": [["lentejas", 220], ["arroz", 130], ["ensalada", 100], ["aceite", 5]]},
    {"n": "Bistec con arroz y frijoles", "i": [["bistec", 140], ["arroz", 130], ["frijoles", 100], ["ensalada", 80], ["aceite", 5]]},
    {"n": "Pollo con quinua y brócoli", "i": [["pollo", 150], ["quinua", 150], ["brocoli", 120], ["aceite", 6]]},
  ],
  merienda: [
    {"n": "Manzana con mantequilla de maní", "veg": 1, "i": [["manzana", 180], ["mantmani", 16]]},
    {"n": "Yogur griego con almendras", "veg": 1, "i": [["yogurgriego", 170], ["almendras", 20]]},
    {"n": "Sándwich pequeño de pavo y queso", "i": [["panint", 45], ["jamonpavo", 50], ["mozzarella", 20]]},
    {"n": "Naranja con nueces", "veg": 1, "i": [["naranja", 200], ["nueces", 20]]},
    {"n": "Requesón con papaya y chía", "veg": 1, "i": [["requeson", 150], ["papaya", 150], ["chia", 10]]},
    {"n": "Manzana con semillas de girasol", "veg": 1, "i": [["manzana", 180], ["girasol", 20]]},
    {"n": "Papaya con chía", "veg": 1, "i": [["papaya", 200], ["chia", 10], ["banana", 60]]},
    {"n": "Tostadas de maíz con palta", "veg": 1, "i": [["tortilla", 60], ["palta", 50], ["tomate", 40]]},
    {"n": "Fruta picada", "veg": 1, "i": [["naranja", 150], ["banana", 100], ["uvas", 100]]},
  ],
  cena: [
    {"n": "Pescado con camote y verduras", "i": [["merluza", 160], ["camote", 180], ["brocoli", 100], ["aceite", 5]]},
    {"n": "Pechuga con ensalada, palta y pan", "i": [["pollo", 150], ["ensalada", 150], ["palta", 60], ["panint", 40]]},
    {"n": "Tortilla de huevos con papa y ensalada", "veg": 1, "i": [["huevo", 150], ["papa", 150], ["ensalada", 100], ["aceite", 5]]},
    {"n": "Camarones con arroz y brócoli", "i": [["camaron", 150], ["arroz", 120], ["brocoli", 100], ["aceite", 6]]},
    {"n": "Frijoles con tortillas y queso fresco", "veg": 1, "i": [["frijoles", 200], ["tortilla", 60], ["quesofresco", 40], ["ensalada", 80]]},
    {"n": "Hummus con pan y vegetales crudos", "veg": 1, "i": [["hummus", 80], ["panint", 70], ["zanahoria", 100], ["pepino", 100]]},
    {"n": "Pollo con camote y ensalada", "i": [["pollo", 150], ["camote", 180], ["ensalada", 120], ["aceite", 5]]},
    {"n": "Frijoles con arroz y palta", "veg": 1, "i": [["frijoles", 200], ["arroz", 130], ["palta", 50], ["ensalada", 80]]},
    {"n": "Carne magra con papa y verduras", "i": [["carnemol", 130], ["papa", 200], ["brocoli", 100], ["zanahoria", 80], ["aceite", 5]]},
  ],
};

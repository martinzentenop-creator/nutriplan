import type { Supplement } from './types';

/** Sugerencias para agregar con un toque. Sin dosis: esa la define cada persona con su envase o su médico. */
export const SUPPLEMENTS = ['Creatina', 'Vitamina D', 'Omega 3', 'Magnesio', 'Multivitamínico', 'Vitamina B12', 'Vitamina C', 'Hierro', 'Zinc', 'Calcio', 'Colágeno', 'Probiótico', 'Cafeína'];

/** Los que corresponden a un día: los que ya tomabas en esa fecha y los que marcaste ese día. */
export const suppsOn = (all: Supplement[], taken: Record<string, number>, ds: string): Supplement[] => all.filter((x) => x.d <= ds || taken[x.id]);

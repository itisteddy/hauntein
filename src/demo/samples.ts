import { sanitizeCandidates, type FoodCandidate } from '../services/contracts';
import yogurtEggTuna from './fixtures/vision.json';

export interface SampleMeal {
  id: string;
  name: string;
  items: FoodCandidate[];
}

function load(raw: unknown): FoodCandidate[] {
  const items = sanitizeCandidates(raw);
  if (!items) throw new Error('Demo fixture does not match the vision schema');
  return items;
}

/** Three bundled sample meals. Labels and ranges are fixtures, not measurements. */
export const SAMPLE_MEALS: readonly SampleMeal[] = [
  { id: 'plate-1', name: 'Yogurt, egg and tuna plate', items: load(yogurtEggTuna) },
  {
    id: 'plate-2',
    name: 'Chicken and lentils',
    items: load({
      items: [
        { label: 'Roasted chicken breast', portionG: { lo: 80, hi: 150 }, confidence: 0.86 },
        { label: 'Cooked lentils', portionG: { lo: 100, hi: 180 }, confidence: 0.7 },
      ],
    }),
  },
  {
    id: 'plate-3',
    name: 'Salmon and cottage cheese',
    items: load({
      items: [
        { label: 'Cooked salmon', portionG: { lo: 70, hi: 140 }, confidence: 0.8 },
        { label: 'Cottage cheese', portionG: { lo: 80, hi: 160 }, confidence: 0.62 },
      ],
    }),
  },
];

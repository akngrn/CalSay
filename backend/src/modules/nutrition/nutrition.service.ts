import { round2 } from '../../utils/text';

export interface Per100gNutrients {
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
}

export interface CalculatedNutrients {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

function scaleNutrient(per100g: number | null, grams: number): number | null {
  if (per100g === null || Number.isNaN(per100g)) {
    return null;
  }
  return round2((grams * per100g) / 100);
}

/**
 * Calculates calories and macros from per-100g values without turning missing (null) values into 0.
 */
export function calculateNutrientsForGrams(
  per100g: Per100gNutrients,
  grams: number,
): CalculatedNutrients {
  if (grams <= 0 || Number.isNaN(grams)) {
    throw new Error('Gramaj 0’dan büyük olmalıdır.');
  }

  return {
    calories: scaleNutrient(per100g.caloriesPer100g, grams),
    protein: scaleNutrient(per100g.proteinPer100g, grams),
    carbs: scaleNutrient(per100g.carbsPer100g, grams),
    fat: scaleNutrient(per100g.fatPer100g, grams),
  };
}

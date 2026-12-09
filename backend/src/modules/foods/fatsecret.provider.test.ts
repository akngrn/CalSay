import { describe, expect, it } from 'vitest';
import { parseFatSecretDescription } from './fatsecret.provider';

describe('parseFatSecretDescription', () => {
  it('parses Per 100g descriptions directly', () => {
    const parsed = parseFatSecretDescription(
      'Per 100g - Calories: 165kcal | Fat: 3.60g | Carbs: 0.00g | Protein: 31.00g',
    );
    expect(parsed.caloriesPer100g).toBe(165);
    expect(parsed.fatPer100g).toBe(3.6);
    expect(parsed.carbsPer100g).toBe(0);
    expect(parsed.proteinPer100g).toBe(31);
    expect(parsed.servingGrams).toBeNull();
  });

  it('scales Per 1 porsiyon (200g) descriptions to 100g', () => {
    const parsed = parseFatSecretDescription(
      'Per 1 porsiyon (200g) - Calories: 320kcal | Fat: 14.00g | Carbs: 28.00g | Protein: 20.00g',
    );
    expect(parsed.caloriesPer100g).toBe(160);
    expect(parsed.fatPer100g).toBe(7);
    expect(parsed.carbsPer100g).toBe(14);
    expect(parsed.proteinPer100g).toBe(10);
    expect(parsed.servingLabel).toBe('1 porsiyon');
    expect(parsed.servingGrams).toBe(200);
  });

  it('handles serving descriptions without explicit gram weight', () => {
    const parsed = parseFatSecretDescription(
      'Per 1 kase - Calories: 180kcal | Fat: 5.00g | Carbs: 24.00g | Protein: 9.00g',
    );
    expect(parsed.caloriesPer100g).toBe(180);
    expect(parsed.servingLabel).toBe('1 kase');
    expect(parsed.servingGrams).toBe(100);
  });
});

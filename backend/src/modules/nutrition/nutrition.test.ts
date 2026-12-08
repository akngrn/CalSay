import { describe, expect, it } from 'vitest';
import { normalizeTurkish } from '../../utils/text';
import { calculateNutrientsForGrams } from './nutrition.service';

describe('nutrition calculation engine', () => {
  it('scales per-100g nutrients accurately', () => {
    const result = calculateNutrientsForGrams(
      {
        caloriesPer100g: 389,
        proteinPer100g: 16.9,
        carbsPer100g: 66.3,
        fatPer100g: 6.9,
      },
      45,
    );

    expect(result.calories).toBeCloseTo(175.05, 1);
    expect(result.protein).toBeCloseTo(7.61, 1);
    expect(result.carbs).toBeCloseTo(29.84, 1);
    expect(result.fat).toBeCloseTo(3.11, 1);
  });

  it('preserves null values instead of turning them into 0', () => {
    const result = calculateNutrientsForGrams(
      {
        caloriesPer100g: 120,
        proteinPer100g: null,
        carbsPer100g: 25,
        fatPer100g: null,
      },
      150,
    );

    expect(result.calories).toBe(180);
    expect(result.protein).toBeNull();
    expect(result.carbs).toBe(37.5);
    expect(result.fat).toBeNull();
  });

  it('throws on non-positive grams', () => {
    expect(() =>
      calculateNutrientsForGrams(
        { caloriesPer100g: 100, proteinPer100g: 10, carbsPer100g: 10, fatPer100g: 2 },
        0,
      ),
    ).toThrow();
  });
});

describe('Turkish text normalization', () => {
  it('normalizes Turkish characters consistently', () => {
    expect(normalizeTurkish('Yoğurt Süzme Çilekli Şeker İlavesiz')).toBe(
      'yogurt suzme cilekli seker ilavesiz',
    );
    expect(normalizeTurkish('Ispanak   ve   Üzüm')).toBe('ispanak ve uzum');
  });
});

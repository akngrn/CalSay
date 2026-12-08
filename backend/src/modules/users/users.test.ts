import { describe, expect, it } from 'vitest';
import { calculateBmrAndTdee } from './users.service';

describe('Mifflin-St Jeor BMR and TDEE calculation', () => {
  it('calculates BMR and TDEE for male profile', () => {
    const res = calculateBmrAndTdee({
      age: 30,
      gender: 'male',
      heightCm: 180,
      weightKg: 80,
      activityLevel: 'moderate',
    });

    // 10*80 + 6.25*180 - 5*30 + 5 = 800 + 1125 - 150 + 5 = 1780
    expect(res?.bmr).toBe(1780);
    expect(res?.tdee).toBe(Math.round(1780 * 1.55));
    expect(res?.minSafeCalories).toBe(1500);
    expect(res?.isEstimate).toBe(true);
  });

  it('returns null when required profile fields are missing', () => {
    const res = calculateBmrAndTdee({
      age: 28,
      gender: 'female',
      heightCm: null,
      weightKg: 60,
      activityLevel: 'light',
    });
    expect(res).toBeNull();
  });
});

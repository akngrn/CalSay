import { z } from 'zod';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  age: z.number().int().min(13).max(120).nullable().optional(),
  gender: z.enum(['male', 'female', 'other']).nullable().optional(),
  heightCm: z.number().min(80).max(260).nullable().optional(),
  currentWeightKg: z.number().min(25).max(400).nullable().optional(),
  bodyFatPct: z.number().min(2).max(70).nullable().optional(),
  activityLevel: z
    .enum(['sedentary', 'light', 'moderate', 'active', 'very_active'])
    .nullable()
    .optional(),
});

export const updateGoalsSchema = z.object({
  dailyCalories: z.number().int().min(1200, 'Güvenli beslenme için günlük kalori hedefi en az 1200 kcal olmalıdır.').max(10000),
  proteinG: z.number().int().min(20).max(600),
  carbsG: z.number().int().min(20).max(1200),
  fatG: z.number().int().min(15).max(400),
  targetWeightKg: z.number().min(30).max(400).nullable().optional(),
  dailyWaterMl: z.number().int().min(500).max(10000).optional(),
});

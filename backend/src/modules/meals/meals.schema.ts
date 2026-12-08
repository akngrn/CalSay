import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
export const mealTypeEnum = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);

export const addMealEntrySchema = z.object({
  date: z.string().regex(dateRegex, 'Tarih YYYY-AA-GG formatında olmalıdır.'),
  mealType: mealTypeEnum,
  foodId: z.string().uuid('Geçersiz besin kimliği.'),
  grams: z.number().positive('Gramaj 0’dan büyük olmalıdır.').max(10000),
  servingLabel: z.string().trim().max(80).optional().nullable(),
});

export const updateMealEntrySchema = z.object({
  grams: z.number().positive('Gramaj 0’dan büyük olmalıdır.').max(10000).optional(),
  mealType: mealTypeEnum.optional(),
  servingLabel: z.string().trim().max(80).optional().nullable(),
});

export const copyMealSchema = z.object({
  sourceDate: z.string().regex(dateRegex, 'Kaynak tarih YYYY-AA-GG formatında olmalıdır.'),
  sourceMealType: mealTypeEnum,
  targetDate: z.string().regex(dateRegex, 'Hedef tarih YYYY-AA-GG formatında olmalıdır.'),
  targetMealType: mealTypeEnum,
});

export const repeatEntrySchema = z.object({
  targetDate: z.string().regex(dateRegex, 'Hedef tarih YYYY-AA-GG formatında olmalıdır.'),
  targetMealType: mealTypeEnum,
});

export type AddMealEntryInput = z.infer<typeof addMealEntrySchema>;
export type UpdateMealEntryInput = z.infer<typeof updateMealEntrySchema>;
export type CopyMealInput = z.infer<typeof copyMealSchema>;
export type RepeatEntryInput = z.infer<typeof repeatEntrySchema>;

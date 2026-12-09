import { z } from 'zod';

export const createCustomFoodSchema = z.object({
  name: z.string().trim().min(2, 'Ürün adı en az 2 karakter olmalıdır.').max(150),
  brand: z.string().trim().max(100).optional().nullable(),
  preparationState: z.enum(['raw', 'cooked', 'prepared']).default('prepared'),
  barcode: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-]{4,32}$/, 'Geçerli bir barkod giriniz.')
    .optional()
    .nullable(),
  caloriesPer100g: z.number().min(0).max(2000).nullable(),
  proteinPer100g: z.number().min(0).max(100).nullable(),
  carbsPer100g: z.number().min(0).max(100).nullable(),
  fatPer100g: z.number().min(0).max(100).nullable(),
  fiberPer100g: z.number().min(0).max(100).optional().nullable(),
  servingLabel: z.string().trim().max(60).optional().nullable(),
  servingGrams: z.number().positive().max(5000).optional().nullable(),
});

export const upsertFoodServingSchema = z.object({
  label: z.string().trim().min(1, 'Porsiyon adı boş olamaz.').max(60).default('1 adet'),
  grams: z.number().positive('Gramaj 0’dan büyük olmalıdır.').max(5000, 'Gramaj en fazla 5000 g olabilir.'),
});

export const analyzeFoodImageSchema = z.object({
  imageBase64: z
    .string()
    .trim()
    .min(100, 'Geçerli bir görsel yükleyiniz.')
    .max(3_200_000, 'Görsel boyutu çok büyük (maksimum ~2.3 MB).'),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  hint: z.string().trim().max(160).optional(),
});

export type CreateCustomFoodInput = z.infer<typeof createCustomFoodSchema>;
export type UpsertFoodServingInput = z.infer<typeof upsertFoodServingSchema>;
export type AnalyzeFoodImageInput = z.infer<typeof analyzeFoodImageSchema>;

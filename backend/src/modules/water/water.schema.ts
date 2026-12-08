import { z } from 'zod';

export const addWaterSchema = z.object({
  amountMl: z.number().int().min(50).max(5000),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

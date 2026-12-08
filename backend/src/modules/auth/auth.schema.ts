import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Ad en az 2 karakter olmalıdır.')
    .max(80, 'Ad en fazla 80 karakter olabilir.'),
  email: z.string().trim().email('Geçerli bir e-posta adresi giriniz.').toLowerCase(),
  password: z
    .string()
    .min(8, 'Şifre en az 8 karakter olmalıdır.')
    .max(128, 'Şifre en fazla 128 karakter olabilir.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi giriniz.').toLowerCase(),
  password: z.string().min(1, 'Şifre gereklidir.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

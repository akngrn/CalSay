import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  OPEN_FOOD_FACTS_USER_AGENT: z
    .string()
    .default('CalSay/1.0 (https://github.com/calsay-app)'),
  FATSECRET_CLIENT_ID: z.string().optional().default(''),
  FATSECRET_CLIENT_SECRET: z.string().optional().default(''),
  FATSECRET_REGION: z.string().optional().default('TR'),
  FATSECRET_LANGUAGE: z.string().optional().default('tr'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().optional().default('gemini-3.5-flash-lite'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

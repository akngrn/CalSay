-- Add new FoodSource enum values for USDA and FatSecret
ALTER TYPE "FoodSource" ADD VALUE IF NOT EXISTS 'usda';
ALTER TYPE "FoodSource" ADD VALUE IF NOT EXISTS 'fatsecret';

-- Enable pg_trgm for fast substring / ILIKE search over 100,000+ food rows
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "foods_normalized_name_trgm_idx"
  ON "foods" USING GIN ("normalized_name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "foods_normalized_brand_trgm_idx"
  ON "foods" USING GIN ("normalized_brand" gin_trgm_ops);

import fs from 'node:fs';
import { PreparationState, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { normalizeTurkish, round2 } from '../utils/text';

interface UsdaNutrientEntry {
  number?: string;
  name?: string;
  unitName?: string;
  nutrient?: {
    id?: number;
    number?: string;
    name?: string;
    unitName?: string;
  };
  amount?: number;
}

interface UsdaPortionEntry {
  gramWeight?: number;
  portionDescription?: string;
  modifier?: string;
  amount?: number;
  measureUnit?: {
    name?: string;
  };
}

interface UsdaFoodItem {
  fdcId?: number;
  description?: string;
  foodNutrients?: UsdaNutrientEntry[];
  foodPortions?: UsdaPortionEntry[];
}

interface ParsedUsdaRow {
  food: Prisma.FoodCreateManyInput;
  servings: { label: string; grams: number }[];
}

function inferPreparationState(description: string): PreparationState {
  const lower = description.toLowerCase();
  if (/\b(raw|uncooked|fresh)\b/.test(lower)) return 'raw';
  if (/\b(cooked|boiled|grilled|roasted|baked|fried|steamed|braised)\b/.test(lower)) {
    return 'cooked';
  }
  return 'prepared';
}

function extractNutrients(nutrients: UsdaNutrientEntry[] = []) {
  let calories: number | null = null;
  let protein: number | null = null;
  let carbs: number | null = null;
  let fat: number | null = null;
  let fiber: number | null = null;

  for (const entry of nutrients) {
    const num = entry.nutrient?.number ?? entry.number;
    const id = entry.nutrient?.id;
    const unit = (entry.nutrient?.unitName ?? entry.unitName)?.toLowerCase();
    const amount = entry.amount;

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
      continue;
    }

    if ((num === '208' || id === 1008 || num === '957' || num === '958') && unit === 'kcal') {
      if (calories === null) calories = round2(amount);
    } else if (num === '203' || id === 1003) {
      protein = round2(amount);
    } else if (num === '204' || id === 1004) {
      fat = round2(amount);
    } else if (num === '205' || id === 1005) {
      carbs = round2(amount);
    } else if (num === '291' || id === 1079) {
      fiber = round2(amount);
    }
  }

  return { calories, protein, carbs, fat, fiber };
}

function extractPortions(portions: UsdaPortionEntry[] = []) {
  const seen = new Set<string>();
  const result: { label: string; grams: number }[] = [];

  for (const p of portions) {
    if (!p.gramWeight || p.gramWeight <= 0) continue;
    const unitName = p.measureUnit?.name && p.measureUnit.name !== 'undetermined'
      ? p.measureUnit.name
      : '';
    const rawLabel =
      p.portionDescription?.trim() ||
      [p.amount ?? 1, unitName, p.modifier].filter(Boolean).join(' ').trim() ||
      '1 porsiyon';

    const label = rawLabel.slice(0, 120);
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      label,
      grams: round2(p.gramWeight),
    });
  }

  return result;
}

function parseUsdaItem(item: UsdaFoodItem): ParsedUsdaRow | null {
  const fdcId = item.fdcId;
  const description = item.description?.trim();
  if (!fdcId || !description) return null;

  const { calories, protein, carbs, fat, fiber } = extractNutrients(item.foodNutrients);
  if (calories === null && protein === null && carbs === null && fat === null) {
    return null;
  }

  const now = new Date();
  return {
    food: {
      name: description.slice(0, 255),
      normalizedName: normalizeTurkish(description).slice(0, 255),
      brand: null,
      normalizedBrand: null,
      preparationState: inferPreparationState(description),
      source: 'usda',
      externalId: `usda_${fdcId}`,
      imageUrl: null,
      caloriesPer100g: calories,
      proteinPer100g: protein,
      carbsPer100g: carbs,
      fatPer100g: fat,
      fiberPer100g: fiber,
      lastSyncedAt: now,
    },
    servings: extractPortions(item.foodPortions),
  };
}

async function flushBatch(batch: ParsedUsdaRow[]): Promise<number> {
  if (batch.length === 0) return 0;

  const result = await prisma.food.createMany({
    data: batch.map((r) => r.food),
    skipDuplicates: true,
  });

  const externalIds = batch
    .map((r) => r.food.externalId)
    .filter((id): id is string => Boolean(id));

  const foods = await prisma.food.findMany({
    where: {
      source: 'usda',
      externalId: { in: externalIds },
    },
    select: { id: true, externalId: true },
  });

  const idByExt = new Map(foods.map((f) => [f.externalId, f.id]));
  const servingRows: Prisma.FoodServingCreateManyInput[] = [];

  for (const row of batch) {
    const foodId = row.food.externalId ? idByExt.get(row.food.externalId) : undefined;
    if (!foodId) continue;

    for (const s of row.servings) {
      servingRows.push({
        foodId,
        label: s.label,
        grams: s.grams,
      });
    }
  }

  if (servingRows.length > 0) {
    await prisma.foodServing.createMany({ data: servingRows, skipDuplicates: true });
  }

  return result.count;
}

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 ? process.argv[idx + 1] : undefined;
}

async function importFromUsdaApi(apiKey: string, dataType: string, batchSize: number, maxPages: number) {
  let page = 1;
  let parsedCount = 0;
  let insertedCount = 0;
  let batch: ParsedUsdaRow[] = [];

  while (page <= maxPages) {
    const url =
      `https://api.nal.usda.gov/fdc/v1/foods/list` +
      `?dataType=${encodeURIComponent(dataType)}&pageSize=200&pageNumber=${page}&api_key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`[USDA API] Page ${page} HTTP ${res.status}, stopping.`);
      break;
    }

    const items = (await res.json()) as UsdaFoodItem[];
    if (!Array.isArray(items) || items.length === 0) break;

    for (const item of items) {
      const parsed = parseUsdaItem(item);
      if (!parsed) continue;
      parsedCount++;
      batch.push(parsed);

      if (batch.length >= batchSize) {
        insertedCount += await flushBatch(batch);
        batch = [];
      }
    }

    console.log(`[USDA API] Page ${page} | Valid: ${parsedCount} | Inserted: ${insertedCount}`);
    if (items.length < 200) break;
    page++;
  }

  if (batch.length > 0) {
    insertedCount += await flushBatch(batch);
  }

  console.log(
    `[USDA API Import Complete] Valid: ${parsedCount} | Newly Inserted: ${insertedCount}`,
  );
}

async function main() {
  const filePath = getArgValue('--file');
  const useApi = process.argv.includes('--api');
  const apiKey = getArgValue('--api-key') ?? 'DEMO_KEY';
  const dataType = getArgValue('--data-type') ?? 'Foundation';
  const maxPages = Number(getArgValue('--max-pages') ?? 10);
  const batchSize = Number(getArgValue('--batch') ?? 500);

  if (useApi) {
    await importFromUsdaApi(apiKey, dataType, batchSize, maxPages);
    return;
  }

  if (!filePath) {
    console.log(
      'Usage:\n' +
        '  npm run import:usda -- --api\n' +
        '  npm run import:usda -- --file ./data/FoodData_Central_foundation_food_json.json\n' +
        '  npm run import:usda -- --file ./data/FoodData_Central_sr_legacy_food_json.json\n',
    );
    process.exit(1);
  }

  console.log(`Reading USDA JSON from: ${filePath}`);
  const rawJson = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as
    | UsdaFoodItem[]
    | {
        FoundationFoods?: UsdaFoodItem[];
        SRLegacyFoods?: UsdaFoodItem[];
        SurveyFoods?: UsdaFoodItem[];
        BrandedFoods?: UsdaFoodItem[];
      };

  const items: UsdaFoodItem[] = Array.isArray(rawJson)
    ? rawJson
    : rawJson.FoundationFoods ||
      rawJson.SRLegacyFoods ||
      rawJson.SurveyFoods ||
      rawJson.BrandedFoods ||
      [];

  console.log(`Loaded ${items.length} USDA records. Importing in batches of ${batchSize}...`);

  let parsedCount = 0;
  let insertedCount = 0;
  let batch: ParsedUsdaRow[] = [];

  for (const item of items) {
    const parsed = parseUsdaItem(item);
    if (!parsed) continue;
    parsedCount++;
    batch.push(parsed);

    if (batch.length >= batchSize) {
      insertedCount += await flushBatch(batch);
      batch = [];
      console.log(`[USDA Import] Parsed: ${parsedCount} | Inserted: ${insertedCount}`);
    }
  }

  if (batch.length > 0) {
    insertedCount += await flushBatch(batch);
  }

  console.log(
    `[USDA Import Complete] Total: ${items.length} | Valid: ${parsedCount} | Newly Inserted: ${insertedCount}`,
  );
}

main()
  .catch((err) => {
    console.error('USDA import failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

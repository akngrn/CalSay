import fs from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import zlib from 'node:zlib';
import { PreparationState, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { inferDefaultServing, parseGramsFromServingText } from '../modules/foods/portionInference';
import { normalizeTurkish, round2 } from '../utils/text';

const DEFAULT_OFF_JSONL_GZ_URL =
  'https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz';

interface RawOffProduct {
  code?: string;
  product_name?: string;
  product_name_tr?: string;
  brands?: string;
  countries_tags?: string[];
  lang?: string;
  image_front_small_url?: string;
  image_url?: string;
  serving_quantity?: number | string;
  serving_size?: string;
  quantity?: string;
  product_quantity?: number | string;
  product_quantity_unit?: string;
  nutriments?: Record<string, unknown>;
}

interface ParsedOffRow {
  food: Prisma.FoodCreateManyInput;
  barcode: string | null;
  servingLabel: string | null;
  servingGrams: number | null;
}

function toNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) && num >= 0 && num <= 10000 ? round2(num) : null;
}

function inferPreparationState(name: string): PreparationState {
  const lower = name.toLowerCase();
  if (/\b(çiğ|cig|raw|taze)\b/.test(lower)) return 'raw';
  if (
    /\b(pişmiş|pismis|haşlanmış|haslanmis|ızgara|izgara|fırın|firin|cooked|boiled|grilled|roasted)\b/.test(
      lower,
    )
  ) {
    return 'cooked';
  }
  return 'prepared';
}

function isTurkeyProduct(product: RawOffProduct, countryTag: string): boolean {
  if (countryTag === 'all') return true;
  if (Array.isArray(product.countries_tags) && product.countries_tags.includes(countryTag)) {
    return true;
  }
  if (product.lang === 'tr' || Boolean(product.product_name_tr?.trim())) {
    return true;
  }
  return false;
}

function parseOffProduct(product: RawOffProduct): ParsedOffRow | null {
  const code = product.code?.trim();
  const rawName = (product.product_name_tr || product.product_name || '').trim();
  if (!code || !rawName || code.length > 64) {
    return null;
  }

  const nutriments = product.nutriments ?? {};
  let calories = toNullableNumber(nutriments['energy-kcal_100g']);
  if (calories === null) {
    const kj = toNullableNumber(nutriments['energy-kj_100g'] ?? nutriments['energy_100g']);
    if (kj !== null) {
      calories = round2(kj / 4.184);
    }
  }

  const protein = toNullableNumber(nutriments['proteins_100g']);
  const carbs = toNullableNumber(nutriments['carbohydrates_100g']);
  const fat = toNullableNumber(nutriments['fat_100g']);
  const fiber = toNullableNumber(nutriments['fiber_100g']);

  // Skip entries with no macro or calorie data at all
  if (calories === null && protein === null && carbs === null && fat === null) {
    return null;
  }

  const brand = product.brands?.split(',')[0]?.trim() || null;
  const rawServingQty = toNullableNumber(product.serving_quantity);
  const rawServingLabel = product.serving_size?.trim() || null;
  const parsedServingGrams =
    rawServingQty && rawServingQty > 0
      ? rawServingQty
      : parseGramsFromServingText(rawServingLabel);

  let servingGrams: number | null = parsedServingGrams;
  let servingLabel: string | null =
    parsedServingGrams && rawServingLabel
      ? rawServingLabel
      : parsedServingGrams
        ? '1 porsiyon'
        : null;

  if (!servingGrams || !servingLabel) {
    const inferred = inferDefaultServing({
      name: rawName,
      quantity: product.quantity,
      productQuantity: product.product_quantity,
      productQuantityUnit: product.product_quantity_unit,
    });
    if (inferred) {
      servingGrams = inferred.grams;
      servingLabel = inferred.label;
    }
  }

  const now = new Date();
  return {
    food: {
      name: rawName.slice(0, 255),
      normalizedName: normalizeTurkish(rawName).slice(0, 255),
      brand: brand ? brand.slice(0, 255) : null,
      normalizedBrand: brand ? normalizeTurkish(brand).slice(0, 255) : null,
      preparationState: inferPreparationState(rawName),
      source: 'open_food_facts',
      externalId: code,
      imageUrl: product.image_front_small_url || product.image_url || null,
      caloriesPer100g: calories,
      proteinPer100g: protein,
      carbsPer100g: carbs,
      fatPer100g: fat,
      fiberPer100g: fiber,
      lastSyncedAt: now,
    },
    barcode: /^\d{4,32}$/.test(code) ? code : null,
    servingLabel: servingLabel ? servingLabel.slice(0, 120) : null,
    servingGrams,
  };
}

async function flushBatch(batch: ParsedOffRow[]): Promise<number> {
  if (batch.length === 0) return 0;

  const result = await prisma.food.createMany({
    data: batch.map((r) => r.food),
    skipDuplicates: true,
  });

  const externalIds = batch
    .map((r) => r.food.externalId)
    .filter((id): id is string => Boolean(id));

  const insertedFoods = await prisma.food.findMany({
    where: {
      source: 'open_food_facts',
      externalId: { in: externalIds },
    },
    select: { id: true, externalId: true },
  });

  const idByExt = new Map(insertedFoods.map((f) => [f.externalId, f.id]));

  const barcodeRows: Prisma.FoodBarcodeCreateManyInput[] = [];
  const servingRows: Prisma.FoodServingCreateManyInput[] = [];

  for (const row of batch) {
    const foodId = row.food.externalId ? idByExt.get(row.food.externalId) : undefined;
    if (!foodId) continue;

    if (row.barcode) {
      barcodeRows.push({ foodId, barcode: row.barcode });
    }
    if (row.servingLabel && row.servingGrams && row.servingGrams > 0) {
      servingRows.push({
        foodId,
        label: row.servingLabel,
        grams: row.servingGrams,
      });
    }
  }

  if (barcodeRows.length > 0) {
    await prisma.foodBarcode.createMany({ data: barcodeRows, skipDuplicates: true });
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

async function openInputStream(filePath?: string, url?: string): Promise<NodeJS.ReadableStream> {
  if (filePath) {
    const fileStream = fs.createReadStream(filePath);
    return filePath.endsWith('.gz') ? fileStream.pipe(zlib.createGunzip()) : fileStream;
  }

  const targetUrl = url || DEFAULT_OFF_JSONL_GZ_URL;
  console.log(`Downloading stream from: ${targetUrl}`);
  const response = await fetch(targetUrl);
  if (!response.ok || !response.body) {
    throw new Error(`Failed to fetch ${targetUrl}: HTTP ${response.status}`);
  }
  const nodeStream = Readable.fromWeb(response.body as never);
  return targetUrl.endsWith('.gz') ? nodeStream.pipe(zlib.createGunzip()) : nodeStream;
}

async function importFromTurkeyApi(batchSize: number, limit: number) {
  const pageSize = 100;
  const fields = [
    'code',
    'product_name',
    'product_name_tr',
    'brands',
    'image_front_small_url',
    'image_url',
    'serving_quantity',
    'serving_size',
    'quantity',
    'product_quantity',
    'product_quantity_unit',
    'nutriments',
  ].join(',');

  let page = 1;
  let totalCount = Infinity;
  let scanned = 0;
  let matched = 0;
  let inserted = 0;
  let batch: ParsedOffRow[] = [];

  while ((page - 1) * pageSize < totalCount) {
    const url =
      `https://world.openfoodfacts.org/api/v2/search` +
      `?countries_tags_en=turkey&page_size=${pageSize}&page=${page}&fields=${fields}`;

    let res: Response | null = null;
    for (let attempt = 1; attempt <= 4; attempt++) {
      res = await fetch(url, {
        headers: {
          'User-Agent': 'CalSay/1.0 (contact@calsay.local)',
          Accept: 'application/json',
        },
      });
      if (res.ok || (res.status !== 429 && res.status < 500)) break;
      const waitMs = attempt * 2000;
      console.warn(`[OFF API] Page ${page} HTTP ${res.status}, retrying in ${waitMs}ms...`);
      await new Promise((r) => setTimeout(r, waitMs));
    }

    if (!res || !res.ok) {
      console.warn(`[OFF API] Page ${page} HTTP ${res?.status ?? 'ERR'}, stopping.`);
      break;
    }

    const data = (await res.json()) as {
      count?: number;
      products?: RawOffProduct[];
    };

    if (typeof data.count === 'number') {
      totalCount = data.count;
    }

    const products = data.products ?? [];
    if (products.length === 0) break;

    for (const raw of products) {
      scanned++;
      const parsed = parseOffProduct(raw);
      if (!parsed) continue;
      matched++;
      batch.push(parsed);

      if (batch.length >= batchSize) {
        inserted += await flushBatch(batch);
        batch = [];
      }

      if (limit > 0 && matched >= limit) break;
    }

    console.log(
      `[OFF API] Page ${page}/${Math.ceil(totalCount / pageSize)} | Scanned: ${scanned} | Valid: ${matched} | Inserted: ${inserted}`,
    );

    if (limit > 0 && matched >= limit) break;
    page++;
  }

  if (batch.length > 0) {
    inserted += await flushBatch(batch);
  }

  console.log(
    `[OFF API Import Complete] Scanned: ${scanned} | Valid: ${matched} | Newly Inserted: ${inserted}`,
  );
}

async function main() {
  const filePath = getArgValue('--file');
  const url = getArgValue('--url');
  const useDownload = process.argv.includes('--download');
  const useApiTurkey = process.argv.includes('--api-turkey');
  const countryTag = getArgValue('--country') ?? 'en:turkey';
  const batchSize = Number(getArgValue('--batch') ?? 1000);
  const limit = Number(getArgValue('--limit') ?? 0);

  if (useApiTurkey) {
    await importFromTurkeyApi(batchSize, limit);
    return;
  }

  if (!filePath && !url && !useDownload) {
    console.log(
      'Usage:\n' +
        '  npm run import:off -- --api-turkey\n' +
        '  npm run import:off -- --file ./data/turkey-products.jsonl.gz\n' +
        '  npm run import:off -- --download --country en:turkey\n' +
        '  npm run import:off -- --url <jsonl-or-gz-url> --country all\n',
    );
    process.exit(1);
  }

  const stream = await openInputStream(filePath, url);
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  let scanned = 0;
  let matched = 0;
  let inserted = 0;
  let batch: ParsedOffRow[] = [];

  for await (const line of rl) {
    if (!line.trim()) continue;
    scanned++;

    if (scanned % 25000 === 0) {
      console.log(`[OFF Stream] Scanned: ${scanned} | Matched: ${matched} | Inserted: ${inserted}`);
    }

    let raw: RawOffProduct;
    try {
      raw = JSON.parse(line) as RawOffProduct;
    } catch {
      continue;
    }

    if (!isTurkeyProduct(raw, countryTag)) {
      continue;
    }

    const parsed = parseOffProduct(raw);
    if (!parsed) continue;

    matched++;
    batch.push(parsed);

    if (batch.length >= batchSize) {
      inserted += await flushBatch(batch);
      batch = [];
      console.log(
        `[OFF Import] Scanned: ${scanned} | Matched: ${matched} | Inserted: ${inserted}`,
      );
    }

    if (limit > 0 && matched >= limit) {
      break;
    }
  }

  if (batch.length > 0) {
    inserted += await flushBatch(batch);
  }

  console.log(
    `[OFF Import Complete] Scanned: ${scanned} | Matched: ${matched} | Newly Inserted: ${inserted}`,
  );
}

main()
  .catch((err) => {
    console.error('OFF import failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

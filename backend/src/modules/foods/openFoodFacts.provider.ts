import { PreparationState } from '@prisma/client';
import { env } from '../../config/env';
import { round2 } from '../../utils/text';
import {
  ExternalFoodItem,
  ExternalSearchResult,
  FoodDataProvider,
} from './foodProvider.interface';
import { inferDefaultServing, parseGramsFromServingText } from './portionInference';

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_tr?: string;
  brands?: string;
  image_front_small_url?: string;
  image_url?: string;
  serving_quantity?: number | string;
  serving_size?: string;
  quantity?: string;
  product_quantity?: number | string;
  product_quantity_unit?: string;
  nutriments?: Record<string, unknown>;
}

const FIELDS = [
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

function toNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') {
    return null;
  }
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) && num >= 0 ? round2(num) : null;
}

function inferPreparationState(name: string): PreparationState {
  const lower = name.toLowerCase();
  if (/\b(çiğ|cig|raw|taze)\b/.test(lower)) {
    return 'raw';
  }
  if (/\b(pişmiş|pismis|haşlanmış|haslanmis|ızgara|izgara|fırın|firin|cooked|boiled|grilled|roasted)\b/.test(lower)) {
    return 'cooked';
  }
  return 'prepared';
}

function mapOffProduct(product: OffProduct): ExternalFoodItem | null {
  const code = product.code?.trim();
  const rawName = (product.product_name_tr || product.product_name || '').trim();
  if (!code || !rawName) {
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

  return {
    externalId: code,
    barcode: code,
    name: rawName,
    brand: product.brands?.split(',')[0]?.trim() || null,
    imageUrl: product.image_front_small_url || product.image_url || null,
    preparationState: inferPreparationState(rawName),
    caloriesPer100g: calories,
    proteinPer100g: toNullableNumber(nutriments['proteins_100g']),
    carbsPer100g: toNullableNumber(nutriments['carbohydrates_100g']),
    fatPer100g: toNullableNumber(nutriments['fat_100g']),
    fiberPer100g: toNullableNumber(nutriments['fiber_100g']),
    servingGrams,
    servingLabel,
  };
}

export class OpenFoodFactsProvider implements FoodDataProvider {
  public readonly providerName = 'open_food_facts';
  private readonly baseUrl = 'https://world.openfoodfacts.org';
  private readonly trSearchUrl = 'https://tr.openfoodfacts.org';
  private readonly timeoutMs = 8000;

  private async fetchJson<T>(url: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': env.OPEN_FOOD_FACTS_USER_AGENT,
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`OpenFoodFacts HTTP ${response.status}`);
      }

      return (await response.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  async search(query: string, page: number, pageSize: number): Promise<ExternalSearchResult> {
    const params = new URLSearchParams({
      search_terms: query,
      search_simple: '1',
      action: 'process',
      json: '1',
      page: String(page),
      page_size: String(pageSize),
      fields: FIELDS,
    });

    const endpoints = [
      `${this.trSearchUrl}/cgi/search.pl?${params.toString()}`,
      `${this.baseUrl}/cgi/search.pl?${params.toString()}`,
    ];

    for (const url of endpoints) {
      try {
        const data = await this.fetchJson<{
          count?: number;
          products?: OffProduct[];
        }>(url);

        const items = (data.products ?? [])
          .map(mapOffProduct)
          .filter((item): item is ExternalFoodItem => item !== null);

        return {
          items,
          totalCount: data.count ?? items.length,
          providerUnavailable: false,
        };
      } catch (err) {
        console.warn(`OpenFoodFacts search failed (${url}):`, (err as Error).message);
      }
    }

    return {
      items: [],
      totalCount: 0,
      providerUnavailable: true,
    };
  }

  async findByBarcode(
    barcode: string,
  ): Promise<{ item: ExternalFoodItem | null; providerUnavailable: boolean }> {
    const cleanBarcode = encodeURIComponent(barcode.trim());
    const url = `${this.baseUrl}/api/v2/product/${cleanBarcode}?fields=${FIELDS}`;

    try {
      const data = await this.fetchJson<{
        status?: number;
        product?: OffProduct;
      }>(url);

      if (data.status !== 1 || !data.product) {
        return { item: null, providerUnavailable: false };
      }

      return {
        item: mapOffProduct({ ...data.product, code: data.product.code || barcode }),
        providerUnavailable: false,
      };
    } catch (err) {
      console.warn('OpenFoodFacts barcode lookup unavailable:', (err as Error).message);
      return { item: null, providerUnavailable: true };
    }
  }
}

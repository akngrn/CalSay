import { PreparationState } from '@prisma/client';
import { env } from '../../config/env';
import { round2 } from '../../utils/text';
import {
  ExternalFoodItem,
  ExternalSearchResult,
  FoodDataProvider,
} from './foodProvider.interface';

interface FatSecretTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface FatSecretFoodSummary {
  food_id?: string;
  food_name?: string;
  food_type?: string;
  brand_name?: string;
  food_description?: string;
  food_url?: string;
}

interface FatSecretSearchResponse {
  foods?: {
    food?: FatSecretFoodSummary | FatSecretFoodSummary[];
    total_results?: string;
  };
  error?: {
    code?: number;
    message?: string;
  };
}

interface ParsedDescription {
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  servingLabel: string | null;
  servingGrams: number | null;
}

function inferPreparationState(name: string): PreparationState {
  const lower = name.toLowerCase();
  if (/\b(çiğ|cig|raw|taze)\b/.test(lower)) {
    return 'raw';
  }
  if (
    /\b(pişmiş|pismis|haşlanmış|haslanmis|ızgara|izgara|fırın|firin|kızartma|kizartma|cooked|boiled|grilled|roasted)\b/.test(
      lower,
    )
  ) {
    return 'cooked';
  }
  return 'prepared';
}

/**
 * Parses FatSecret's `food_description` string, e.g.:
 * "Per 100g - Calories: 165kcal | Fat: 3.60g | Carbs: 0.00g | Protein: 31.00g"
 * "Per 1 porsiyon (200g) - Calories: 320kcal | Fat: 14.00g | Carbs: 28.00g | Protein: 20.00g"
 */
export function parseFatSecretDescription(description?: string): ParsedDescription {
  if (!description) {
    return {
      caloriesPer100g: null,
      proteinPer100g: null,
      carbsPer100g: null,
      fatPer100g: null,
      servingLabel: null,
      servingGrams: null,
    };
  }

  const calMatch = description.match(/Calories:\s*([\d.,]+)\s*kcal/i);
  const fatMatch = description.match(/Fat:\s*([\d.,]+)\s*g/i);
  const carbMatch = description.match(/Carbs:\s*([\d.,]+)\s*g/i);
  const protMatch = description.match(/Protein:\s*([\d.,]+)\s*g/i);

  const toNum = (m: RegExpMatchArray | null): number | null => {
    if (!m) return null;
    const val = Number(m[1].replace(',', '.'));
    return Number.isFinite(val) && val >= 0 ? val : null;
  };

  const rawCal = toNum(calMatch);
  const rawFat = toNum(fatMatch);
  const rawCarb = toNum(carbMatch);
  const rawProt = toNum(protMatch);

  // Determine base weight in grams from "Per ..." prefix
  const perSection = description.split('-')[0]?.trim() ?? '';
  let baseGrams: number | null = null;
  let servingLabel: string | null = null;
  let servingGrams: number | null = null;

  const per100Match = perSection.match(/Per\s+100\s*(g|ml)\b/i);
  const parenGramsMatch = perSection.match(/\((\d+(?:[.,]\d+)?)\s*(g|gr|ml)\)/i);
  const directGramsMatch = perSection.match(/Per\s+(\d+(?:[.,]\d+)?)\s*(g|gr|ml)\b/i);

  if (per100Match) {
    baseGrams = 100;
  } else if (parenGramsMatch) {
    baseGrams = Number(parenGramsMatch[1].replace(',', '.'));
    servingGrams = baseGrams;
    const labelPart = perSection
      .replace(/^Per\s+/i, '')
      .replace(/\(.*?\)/, '')
      .trim();
    servingLabel = labelPart || '1 porsiyon';
  } else if (directGramsMatch) {
    baseGrams = Number(directGramsMatch[1].replace(',', '.'));
    servingGrams = baseGrams;
    servingLabel = `${baseGrams}g porsiyon`;
  } else if (perSection) {
    // Unknown gram weight (e.g. "Per 1 serving"); assume 100g reference so macros are preserved
    const labelPart = perSection.replace(/^Per\s+/i, '').trim();
    if (labelPart) {
      servingLabel = labelPart;
      servingGrams = 100;
    }
    baseGrams = 100;
  }

  const factor = baseGrams && baseGrams > 0 ? 100 / baseGrams : 1;

  return {
    caloriesPer100g: rawCal !== null ? round2(rawCal * factor) : null,
    proteinPer100g: rawProt !== null ? round2(rawProt * factor) : null,
    carbsPer100g: rawCarb !== null ? round2(rawCarb * factor) : null,
    fatPer100g: rawFat !== null ? round2(rawFat * factor) : null,
    servingLabel,
    servingGrams,
  };
}

export class FatSecretProvider implements FoodDataProvider {
  public readonly providerName = 'fatsecret';
  private readonly tokenUrl = 'https://oauth.fatsecret.com/connect/token';
  private readonly apiUrl = 'https://platform.fatsecret.com/rest/server.api';
  private readonly timeoutMs = 8000;

  private cachedToken: string | null = null;
  private tokenExpiresAt = 0;

  public isConfigured(): boolean {
    return Boolean(
      env.FATSECRET_CLIENT_ID.trim() && env.FATSECRET_CLIENT_SECRET.trim(),
    );
  }

  private async getAccessToken(): Promise<string> {
    if (this.cachedToken && Date.now() < this.tokenExpiresAt) {
      return this.cachedToken;
    }

    const credentials = Buffer.from(
      `${env.FATSECRET_CLIENT_ID.trim()}:${env.FATSECRET_CLIENT_SECRET.trim()}`,
    ).toString('base64');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.tokenUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          scope: 'basic',
        }),
      });

      if (!response.ok) {
        throw new Error(`FatSecret OAuth HTTP ${response.status}`);
      }

      const data = (await response.json()) as FatSecretTokenResponse;
      this.cachedToken = data.access_token;
      this.tokenExpiresAt = Date.now() + Math.max(data.expires_in - 60, 60) * 1000;
      return this.cachedToken;
    } finally {
      clearTimeout(timer);
    }
  }

  async search(
    query: string,
    page: number,
    pageSize: number,
  ): Promise<ExternalSearchResult> {
    if (!this.isConfigured()) {
      return { items: [], totalCount: 0, providerUnavailable: true };
    }

    try {
      const token = await this.getAccessToken();
      const params = new URLSearchParams({
        method: 'foods.search',
        search_expression: query,
        page_number: String(Math.max(0, page - 1)),
        max_results: String(Math.min(Math.max(1, pageSize), 50)),
        format: 'json',
      });

      if (env.FATSECRET_REGION) {
        params.set('region', env.FATSECRET_REGION);
      }
      if (env.FATSECRET_LANGUAGE) {
        params.set('language', env.FATSECRET_LANGUAGE);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      let data: FatSecretSearchResponse;
      try {
        const response = await fetch(`${this.apiUrl}?${params.toString()}`, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`FatSecret API HTTP ${response.status}`);
        }

        data = (await response.json()) as FatSecretSearchResponse;
      } finally {
        clearTimeout(timer);
      }

      if (data.error) {
        throw new Error(
          `FatSecret API error ${data.error.code}: ${data.error.message}`,
        );
      }

      const rawFoods = data.foods?.food;
      const list = Array.isArray(rawFoods)
        ? rawFoods
        : rawFoods
          ? [rawFoods]
          : [];

      const items: ExternalFoodItem[] = [];
      for (const f of list) {
        const id = f.food_id?.trim();
        const name = f.food_name?.trim();
        if (!id || !name) continue;

        const parsed = parseFatSecretDescription(f.food_description);
        items.push({
          externalId: `fs_${id}`,
          barcode: null,
          name,
          brand: f.brand_name?.trim() || null,
          imageUrl: null,
          preparationState: inferPreparationState(name),
          caloriesPer100g: parsed.caloriesPer100g,
          proteinPer100g: parsed.proteinPer100g,
          carbsPer100g: parsed.carbsPer100g,
          fatPer100g: parsed.fatPer100g,
          fiberPer100g: null,
          servingGrams: parsed.servingGrams,
          servingLabel: parsed.servingLabel,
        });
      }

      return {
        items,
        totalCount: Number(data.foods?.total_results ?? items.length),
        providerUnavailable: false,
      };
    } catch (error) {
      console.warn(
        'FatSecret search failed:',
        error instanceof Error ? error.message : error,
      );
      return {
        items: [],
        totalCount: 0,
        providerUnavailable: true,
      };
    }
  }

  async findByBarcode(): Promise<{
    item: ExternalFoodItem | null;
    providerUnavailable: boolean;
  }> {
    return { item: null, providerUnavailable: false };
  }
}

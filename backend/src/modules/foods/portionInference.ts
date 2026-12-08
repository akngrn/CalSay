import { normalizeTurkish, round2 } from '../../utils/text';

export interface InferredServing {
  label: string;
  grams: number;
}

interface CountableRule {
  pattern: RegExp;
  exclude?: RegExp;
  label: string;
  grams: number;
}

const EGG_EXCLUDE =
  /\b(cikolata|sürpriz|surpriz|kinder|makarna|eriste|sehriye|borek|pogaca|kek|krema|sos|mayonez|toz)\b/;

const COUNTABLE_RULES: CountableRule[] = [
  {
    pattern: /\b(bildircin)\b.*\b(yumurta|egg)\b|\b(yumurta|egg)\b.*\b(bildircin)\b/,
    exclude: EGG_EXCLUDE,
    label: '1 adet',
    grams: 10,
  },
  {
    pattern: /\b(yumurta|yumurtasi|egg|eggs)\b/,
    exclude: EGG_EXCLUDE,
    label: '1 adet',
    grams: 55, // Default M size; L/S/XL handled below
  },
  { pattern: /\b(muz|banana)\b/, exclude: /\b(cip|cips|sut|aroma|puding)\b/, label: '1 adet', grams: 120 },
  { pattern: /\b(elma|apple)\b/, exclude: /\b(sirke|suyu|komposto|cips|turta)\b/, label: '1 adet', grams: 150 },
  { pattern: /\b(portakal|orange)\b/, exclude: /\b(suyu|recel|kabuk|aroma)\b/, label: '1 adet', grams: 180 },
  { pattern: /\b(mandalina|tangerine)\b/, label: '1 adet', grams: 80 },
  { pattern: /\b(armut|pear)\b/, label: '1 adet', grams: 170 },
  { pattern: /\b(seftali|peach)\b/, exclude: /\b(suyu|nektar|ice tea)\b/, label: '1 adet', grams: 150 },
  { pattern: /\b(kivi|kiwi)\b/, label: '1 adet', grams: 75 },
  { pattern: /\b(avokado|avocado)\b/, label: '1 adet', grams: 150 },
  { pattern: /\b(domates|tomato)\b/, exclude: /\b(salca|sos|puresi|corba|kurutulmus)\b/, label: '1 adet', grams: 120 },
  { pattern: /\b(salatalik|hiyar|cucumber)\b/, exclude: /\b(tursu)\b/, label: '1 adet', grams: 100 },
  { pattern: /\b(patates|potato)\b/, exclude: /\b(cips|pure|nisasta|kizartma)\b/, label: '1 adet', grams: 150 },
  { pattern: /\b(sogan|onion)\b/, exclude: /\b(toz|halka|kraker)\b/, label: '1 adet', grams: 110 },
  { pattern: /\b(simit)\b/, label: '1 adet', grams: 100 },
  { pattern: /\b(pogaca)\b/, label: '1 adet', grams: 80 },
  { pattern: /\b(tost ekmegi|dilim ekmek)\b/, label: '1 dilim', grams: 28 },
  { pattern: /\b(hurma|date)\b/, exclude: /\b(surup|oz)\b/, label: '1 adet', grams: 8 },
  { pattern: /\b(ceviz|walnut)\b/, exclude: /\b(ezme|yag|sucuk)\b/, label: '1 adet', grams: 5 },
];

/**
 * Parse gram value from an Open Food Facts serving_size string like "1 egg (53 g)" or "30g".
 */
export function parseGramsFromServingText(text: string | null | undefined): number | null {
  if (!text) return null;
  const normalized = text.trim().toLowerCase().replace(',', '.');
  const match = normalized.match(/(\d+(?:\.\d+)?)\s*(g|gr|gram|ml)\b/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 && val <= 5000 ? round2(val) : null;
}

function parseTotalGrams(
  quantityText: string | null | undefined,
  productQuantity: unknown,
  productQuantityUnit: string | null | undefined,
): number | null {
  const unit = (productQuantityUnit || '').trim().toLowerCase();
  const num = typeof productQuantity === 'number' ? productQuantity : Number(productQuantity);
  if (Number.isFinite(num) && num > 0 && (!unit || unit === 'g' || unit === 'gr')) {
    return round2(num);
  }
  if (Number.isFinite(num) && num > 0 && unit === 'kg') {
    return round2(num * 1000);
  }

  if (!quantityText) return null;
  const q = quantityText.toLowerCase().replace(',', '.');
  const kgMatch = q.match(/(\d+(?:\.\d+)?)\s*kg\b/);
  if (kgMatch) {
    const val = Number(kgMatch[1]) * 1000;
    if (Number.isFinite(val) && val > 0) return round2(val);
  }
  const gMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:g|gr|gram)\b/);
  if (gMatch) {
    const val = Number(gMatch[1]);
    if (Number.isFinite(val) && val > 0) return round2(val);
  }
  return null;
}

function parsePackCount(text: string): number | null {
  // Matches: "15'li", "10 lu", "6'lı", "15 adet", "12 pcs", "10 x"
  const match = text.match(/\b(\d{1,3})\s*(?:'?\s*(?:li|lu)|adet|pcs|pack|x)\b/i);
  if (!match) return null;
  const count = Number(match[1]);
  return Number.isInteger(count) && count >= 2 && count <= 100 ? count : null;
}

function inferEggGramsBySize(normalizedName: string): number {
  if (/\b(xl|ekstra buyuk|cok buyuk|extra large)\b/.test(normalizedName)) return 70;
  if (/\b(l|l boy|buyuk boy|large)\b/.test(normalizedName)) return 63;
  if (/\b(m|m boy|orta boy|medium)\b/.test(normalizedName)) return 55;
  if (/\b(s|s boy|kucuk boy|small)\b/.test(normalizedName)) return 48;
  return 55;
}

/**
 * Infer a default portion (e.g. "1 adet" -> 63g) from product name or package metadata
 * when Open Food Facts does not provide serving_quantity / serving_size.
 */
export function inferDefaultServing(input: {
  name: string;
  quantity?: string | null;
  productQuantity?: unknown;
  productQuantityUnit?: string | null;
}): InferredServing | null {
  const combinedRaw = `${input.name} ${input.quantity ?? ''}`.trim();
  const normalized = normalizeTurkish(combinedRaw);

  // 1. Direct "15 x 63 g" pattern
  const multiPackMatch = combinedRaw
    .toLowerCase()
    .replace(',', '.')
    .match(/\b\d{1,3}\s*x\s*(\d+(?:\.\d+)?)\s*(?:g|gr|gram)\b/);
  if (multiPackMatch) {
    const unitGrams = Number(multiPackMatch[1]);
    if (Number.isFinite(unitGrams) && unitGrams >= 5 && unitGrams <= 1000) {
      return { label: '1 adet', grams: round2(unitGrams) };
    }
  }

  // 2. Pack count + total weight (e.g., "Yumurta 15'li" + 945g => 63g)
  const packCount = parsePackCount(normalized);
  if (packCount) {
    const totalGrams = parseTotalGrams(
      input.quantity,
      input.productQuantity,
      input.productQuantityUnit,
    );
    if (totalGrams) {
      const perUnit = round2(totalGrams / packCount);
      if (perUnit >= 5 && perUnit <= 1000) {
        return { label: '1 adet', grams: perUnit };
      }
    }
  }

  // 3. Smart countable food defaults
  for (const rule of COUNTABLE_RULES) {
    if (!rule.pattern.test(normalized)) continue;
    if (rule.exclude && rule.exclude.test(normalized)) continue;

    if (rule.pattern.source.includes('yumurta') && !rule.pattern.source.includes('bildircin')) {
      return { label: rule.label, grams: inferEggGramsBySize(normalized) };
    }
    return { label: rule.label, grams: rule.grams };
  }

  return null;
}

import { Prisma } from '@prisma/client';
import { normalizeTurkish } from '../../utils/text';

/**
 * Maps normalized Turkish food terms to common English equivalents
 * so Turkish searches also match USDA and international food entries.
 */
const TR_TO_EN_FOOD_TERMS: Record<string, string[]> = {
  // Poultry & Meat
  tavuk: ['chicken'],
  pilic: ['chicken'],
  baget: ['drumstick'],
  gogus: ['breast'],
  gogsu: ['breast'],
  kanat: ['wing'],
  but: ['thigh', 'leg'],
  budu: ['thigh', 'leg'],
  hindi: ['turkey'],
  dana: ['beef', 'veal'],
  sigir: ['beef'],
  et: ['meat', 'beef'],
  eti: ['meat', 'beef'],
  kiyma: ['ground beef', 'minced'],
  kuzu: ['lamb'],
  pirzola: ['chop'],
  biftek: ['steak'],
  bonfile: ['tenderloin'],
  ciger: ['liver'],
  sucuk: ['sausage'],
  sosis: ['sausage', 'frankfurter'],
  pastirma: ['pastrami'],
  jambon: ['ham'],
  kofte: ['meatball'],

  // Fish & Seafood
  balik: ['fish'],
  baligi: ['fish'],
  hamsi: ['anchovy'],
  somon: ['salmon'],
  ton: ['tuna'],
  levrek: ['sea bass', 'bass'],
  cupra: ['sea bream', 'bream'],
  uskumru: ['mackerel'],
  sardalya: ['sardine'],
  palamut: ['bonito'],
  alabalik: ['trout'],
  karides: ['shrimp'],
  kalamar: ['squid', 'calamari'],
  midye: ['mussel'],

  // Dairy & Eggs
  yumurta: ['egg'],
  sut: ['milk'],
  sutu: ['milk'],
  yogurt: ['yogurt'],
  peynir: ['cheese'],
  peyniri: ['cheese'],
  lor: ['ricotta', 'cottage'],
  kasar: ['cheddar', 'kashkaval'],
  tereyagi: ['butter'],
  tereyag: ['butter'],
  kaymak: ['cream'],
  krema: ['cream'],
  kefir: ['kefir'],
  ayran: ['buttermilk', 'yogurt'],

  // Grains, Legumes & Bakery
  ekmek: ['bread'],
  ekmegi: ['bread'],
  pirinc: ['rice'],
  bulgur: ['bulgur'],
  makarna: ['pasta', 'spaghetti'],
  yulaf: ['oat', 'oats'],
  un: ['flour'],
  unu: ['flour'],
  bugday: ['wheat'],
  misir: ['corn'],
  mercimek: ['lentil'],
  nohut: ['chickpea'],
  fasulye: ['bean'],
  barbunya: ['pinto bean', 'cranberry bean'],
  bezelye: ['pea'],
  kinoa: ['quinoa'],
  chia: ['chia'],

  // Vegetables
  domates: ['tomato'],
  salatalik: ['cucumber'],
  biber: ['pepper'],
  sogan: ['onion'],
  sarimsak: ['garlic'],
  patates: ['potato'],
  havuc: ['carrot'],
  ispanak: ['spinach'],
  brokoli: ['broccoli'],
  karnabahar: ['cauliflower'],
  kabak: ['zucchini', 'squash'],
  patlican: ['eggplant'],
  lahana: ['cabbage'],
  marul: ['lettuce'],
  roka: ['arugula'],
  maydanoz: ['parsley'],
  mantar: ['mushroom'],
  enginar: ['artichoke'],
  kereviz: ['celery'],
  turp: ['radish'],
  pancar: ['beet'],
  bamya: ['okra'],
  pirasa: ['leek'],

  // Fruits
  elma: ['apple'],
  armut: ['pear'],
  muz: ['banana'],
  portakal: ['orange'],
  mandalina: ['mandarin', 'tangerine'],
  limon: ['lemon'],
  cilek: ['strawberry'],
  kiraz: ['cherry'],
  visne: ['sour cherry'],
  uzum: ['grape'],
  karpuz: ['watermelon'],
  kavun: ['melon', 'cantaloupe'],
  seftali: ['peach'],
  kayisi: ['apricot'],
  erik: ['plum'],
  incir: ['fig'],
  nar: ['pomegranate'],
  kivi: ['kiwi'],
  avokado: ['avocado'],
  ananas: ['pineapple'],
  ahududu: ['raspberry'],
  bogurtlen: ['blackberry'],
  yabanmersini: ['blueberry'],
  hurma: ['date'],

  // Nuts, Seeds & Oils
  badem: ['almond'],
  ceviz: ['walnut'],
  findik: ['hazelnut'],
  fistik: ['pistachio', 'peanut'],
  yerfistigi: ['peanut'],
  kaju: ['cashew'],
  aycekirdegi: ['sunflower seed'],
  susam: ['sesame'],
  keten: ['flax'],
  zeytin: ['olive'],
  zeytinyagi: ['olive oil'],
  hindistancevizi: ['coconut'],

  // Condiments, Sweets & Drinks
  bal: ['honey'],
  seker: ['sugar'],
  cikolata: ['chocolate'],
  kakao: ['cocoa'],
  kahve: ['coffee'],
  cay: ['tea'],
  tuz: ['salt'],
  karabiber: ['black pepper'],
  tarcin: ['cinnamon'],
  sirke: ['vinegar'],
  hardal: ['mustard'],
  ketcap: ['ketchup'],
  mayonez: ['mayonnaise'],
  salca: ['tomato paste'],

  // Preparation & Attributes
  haslanmis: ['boiled'],
  izgara: ['grilled'],
  kizarmis: ['fried'],
  firin: ['roasted', 'baked'],
  cig: ['raw'],
  kurutulmus: ['dried'],
  yagsiz: ['nonfat', 'fat free', 'skim'],
  tam: ['whole'],
  kirmizi: ['red'],
  yesil: ['green'],
  siyah: ['black'],
  beyaz: ['white', 'feta'],
  sari: ['yellow'],
  taze: ['fresh', 'raw'],
};

function variantMatchesField(variant: string): Prisma.FoodWhereInput {
  const parts = variant.split(' ').filter(Boolean);
  if (parts.length <= 1) {
    return {
      OR: [
        { normalizedName: { contains: variant, mode: 'insensitive' } },
        { normalizedBrand: { contains: variant, mode: 'insensitive' } },
      ],
    };
  }

  return {
    OR: [
      {
        AND: parts.map((part) => ({
          normalizedName: { contains: part, mode: 'insensitive' as const },
        })),
      },
      {
        AND: parts.map((part) => ({
          normalizedBrand: { contains: part, mode: 'insensitive' as const },
        })),
      },
    ],
  };
}

export interface SearchTokenGroup {
  token: string;
  variants: string[];
}

/**
 * Splits a normalized query into token groups, each containing the original
 * Turkish token and any English food equivalents.
 */
export function buildSearchTokenGroups(query: string): SearchTokenGroup[] {
  const normalized = normalizeTurkish(query);
  if (!normalized) {
    return [];
  }

  const tokens = normalized.split(' ').filter(Boolean);
  return tokens.map((token) => {
    const translations = TR_TO_EN_FOOD_TERMS[token] ?? [];
    const variants = Array.from(new Set([token, ...translations]));
    return { token, variants };
  });
}

/**
 * Builds a Prisma filter requiring every query token (either in Turkish or
 * via its English equivalent) to match the food's name or brand.
 */
export function buildTokenizedFoodSearchWhere(query: string): Prisma.FoodWhereInput {
  const groups = buildSearchTokenGroups(query);
  if (groups.length === 0) {
    return {};
  }

  return {
    AND: groups.map((group) => ({
      OR: group.variants.map((variant) => variantMatchesField(variant)),
    })),
  };
}

/**
 * Scores a food item against the normalized query and its bilingual token groups.
 */
export function scoreFoodSearchMatch(
  normalizedName: string,
  normalizedQuery: string,
  tokenGroups: SearchTokenGroup[],
  options: { isWholeFood: boolean; isUserCustom: boolean; isUsda: boolean },
): number {
  let score = 0;

  if (normalizedName === normalizedQuery) {
    score += 120;
  } else if (normalizedName.startsWith(normalizedQuery)) {
    score += 50;
  } else if (normalizedName.includes(normalizedQuery)) {
    score += 25;
  }

  const nameWords = new Set(normalizedName.split(/[\s,()/-]+/).filter(Boolean));

  for (const group of tokenGroups) {
    if (nameWords.has(group.token)) {
      score += 30;
    } else if (normalizedName.includes(group.token)) {
      score += 12;
    } else if (
      group.variants.some((v) =>
        v.split(' ').every((part) => nameWords.has(part)),
      )
    ) {
      score += 22;
    }
  }

  if (options.isWholeFood) score += 45;
  if (options.isUserCustom) score += 30;
  if (options.isUsda) score += 5;

  // Prefer concise, generic names over overly long branded/restaurant descriptions
  score -= Math.min(normalizedName.length, 80) * 0.1;

  return score;
}

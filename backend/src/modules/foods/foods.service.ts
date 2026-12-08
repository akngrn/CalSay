import { Food, FoodBarcode, FoodServing, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { normalizeTurkish } from '../../utils/text';
import { ExternalFoodItem, FoodDataProvider } from './foodProvider.interface';
import { CreateCustomFoodInput, UpsertFoodServingInput } from './foods.schema';
import { OpenFoodFactsProvider } from './openFoodFacts.provider';
import { WHOLE_FOODS_PREFIX, ensureWholeFoodsCatalog } from './wholeFoodsCatalog';

const activeProvider: FoodDataProvider = new OpenFoodFactsProvider();

type FoodWithRelations = Food & {
  barcodes: FoodBarcode[];
  servings: FoodServing[];
};

function toNumberOrNull(val: Prisma.Decimal | null): number | null {
  return val === null ? null : Number(val);
}

export function serializeFood(food: FoodWithRelations, isFavorite = false) {
  return {
    id: food.id,
    name: food.name,
    brand: food.brand,
    preparationState: food.preparationState,
    source: food.source,
    externalId: food.externalId,
    imageUrl: food.imageUrl,
    caloriesPer100g: toNumberOrNull(food.caloriesPer100g),
    proteinPer100g: toNumberOrNull(food.proteinPer100g),
    carbsPer100g: toNumberOrNull(food.carbsPer100g),
    fatPer100g: toNumberOrNull(food.fatPer100g),
    fiberPer100g: toNumberOrNull(food.fiberPer100g),
    lastSyncedAt: food.lastSyncedAt,
    barcodes: food.barcodes.map((b) => b.barcode),
    servings: food.servings.map((s) => ({
      id: s.id,
      label: s.label,
      grams: Number(s.grams),
    })),
    isFavorite,
  };
}

async function cacheExternalFood(item: ExternalFoodItem): Promise<FoodWithRelations> {
  const normalizedName = normalizeTurkish(item.name);
  const normalizedBrand = item.brand ? normalizeTurkish(item.brand) : null;

  const food = await prisma.food.upsert({
    where: {
      source_externalId: {
        source: 'open_food_facts',
        externalId: item.externalId,
      },
    },
    update: {
      name: item.name,
      normalizedName,
      brand: item.brand,
      normalizedBrand,
      imageUrl: item.imageUrl,
      preparationState: item.preparationState,
      caloriesPer100g: item.caloriesPer100g,
      proteinPer100g: item.proteinPer100g,
      carbsPer100g: item.carbsPer100g,
      fatPer100g: item.fatPer100g,
      fiberPer100g: item.fiberPer100g,
      lastSyncedAt: new Date(),
    },
    create: {
      name: item.name,
      normalizedName,
      brand: item.brand,
      normalizedBrand,
      source: 'open_food_facts',
      externalId: item.externalId,
      imageUrl: item.imageUrl,
      preparationState: item.preparationState,
      caloriesPer100g: item.caloriesPer100g,
      proteinPer100g: item.proteinPer100g,
      carbsPer100g: item.carbsPer100g,
      fatPer100g: item.fatPer100g,
      fiberPer100g: item.fiberPer100g,
      lastSyncedAt: new Date(),
    },
    include: {
      barcodes: true,
      servings: true,
    },
  });

  if (item.barcode) {
    const existingBarcode = await prisma.foodBarcode.findUnique({
      where: { barcode: item.barcode },
    });
    if (!existingBarcode) {
      await prisma.foodBarcode.create({
        data: { foodId: food.id, barcode: item.barcode },
      });
    }
  }

  if (item.servingLabel && item.servingGrams && food.servings.length === 0) {
    await prisma.foodServing.create({
      data: {
        foodId: food.id,
        label: item.servingLabel,
        grams: item.servingGrams,
      },
    });
  }

  const refreshed = await prisma.food.findUniqueOrThrow({
    where: { id: food.id },
    include: { barcodes: true, servings: true },
  });

  return refreshed;
}

export async function searchFoods(
  userId: string,
  query: string,
  page = 1,
  pageSize = 20,
) {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      items: [],
      page,
      pageSize,
      hasMore: false,
      externalUnavailable: false,
    };
  }

  const normalizedQuery = normalizeTurkish(trimmed);
  let externalUnavailable = false;

  // Ensure built-in fruits & vegetables are synced, and query Open Food Facts in parallel
  const [, externalResult] = await Promise.all([
    ensureWholeFoodsCatalog(),
    activeProvider.search(trimmed, page, pageSize),
  ]);
  externalUnavailable = externalResult.providerUnavailable;

  if (externalResult.items.length > 0) {
    await Promise.all(
      externalResult.items.map((item) =>
        cacheExternalFood(item).catch((err) => {
          console.warn('Failed to cache OFF item:', err.message);
          return null;
        }),
      ),
    );
  }

  const skip = (page - 1) * pageSize;
  const whereClause: Prisma.FoodWhereInput = {
    AND: [
      {
        OR: [
          { source: 'open_food_facts' },
          { source: 'user_custom', createdByUserId: userId },
        ],
      },
      {
        OR: [
          { normalizedName: { contains: normalizedQuery, mode: 'insensitive' } },
          { normalizedBrand: { contains: normalizedQuery, mode: 'insensitive' } },
        ],
      },
    ],
  };

  const fetchTake = page === 1 ? Math.max(pageSize * 3, 60) : pageSize;

  const [rawLocalItems, totalLocal, favorites] = await Promise.all([
    prisma.food.findMany({
      where: whereClause,
      include: { barcodes: true, servings: true },
      orderBy: [{ source: 'desc' }, { updatedAt: 'desc' }],
      skip,
      take: fetchTake,
    }),
    prisma.food.count({ where: whereClause }),
    prisma.favoriteFood.findMany({
      where: { userId },
      select: { foodId: true },
    }),
  ]);

  const localItems =
    page === 1
      ? rawLocalItems
          .sort((a, b) => {
            const score = (f: FoodWithRelations) => {
              let s = 0;
              if (f.normalizedName === normalizedQuery) s += 100;
              else if (f.normalizedName.startsWith(normalizedQuery)) s += 40;
              if (f.externalId?.startsWith(WHOLE_FOODS_PREFIX)) s += 50;
              if (f.source === 'user_custom') s += 30;
              return s;
            };
            return score(b) - score(a);
          })
          .slice(0, pageSize)
      : rawLocalItems;

  const favSet = new Set(favorites.map((f) => f.foodId));

  return {
    items: localItems.map((item) => serializeFood(item, favSet.has(item.id))),
    page,
    pageSize,
    totalLocal,
    hasMore: skip + localItems.length < totalLocal || (!externalUnavailable && externalResult.items.length === pageSize),
    externalUnavailable,
  };
}

export async function getFoodById(userId: string, foodId: string) {
  const food = await prisma.food.findFirst({
    where: {
      id: foodId,
      OR: [{ source: 'open_food_facts' }, { createdByUserId: userId }],
    },
    include: { barcodes: true, servings: true },
  });

  if (!food) {
    throw new AppError('Besin bulunamadı.', 404, 'FOOD_NOT_FOUND');
  }

  const fav = await prisma.favoriteFood.findUnique({
    where: { userId_foodId: { userId, foodId: food.id } },
  });

  return serializeFood(food, Boolean(fav));
}

export async function findFoodByBarcode(userId: string, barcode: string) {
  const cleanBarcode = barcode.trim();
  const localBarcode = await prisma.foodBarcode.findUnique({
    where: { barcode: cleanBarcode },
    include: {
      food: {
        include: { barcodes: true, servings: true },
      },
    },
  });

  if (
    localBarcode &&
    (localBarcode.food.source === 'open_food_facts' ||
      localBarcode.food.createdByUserId === userId)
  ) {
    const fav = await prisma.favoriteFood.findUnique({
      where: { userId_foodId: { userId, foodId: localBarcode.food.id } },
    });
    return {
      food: serializeFood(localBarcode.food, Boolean(fav)),
      externalUnavailable: false,
    };
  }

  const external = await activeProvider.findByBarcode(cleanBarcode);
  if (!external.item) {
    return {
      food: null,
      externalUnavailable: external.providerUnavailable,
    };
  }

  const cached = await cacheExternalFood(external.item);
  const fav = await prisma.favoriteFood.findUnique({
    where: { userId_foodId: { userId, foodId: cached.id } },
  });

  return {
    food: serializeFood(cached, Boolean(fav)),
    externalUnavailable: false,
  };
}

export async function createCustomFood(userId: string, input: CreateCustomFoodInput) {
  if (input.barcode) {
    const existingBarcode = await prisma.foodBarcode.findUnique({
      where: { barcode: input.barcode },
    });
    if (existingBarcode) {
      throw new AppError('Bu barkod numarası zaten kayıtlı.', 409, 'BARCODE_EXISTS');
    }
  }

  const created = await prisma.food.create({
    data: {
      name: input.name,
      normalizedName: normalizeTurkish(input.name),
      brand: input.brand || null,
      normalizedBrand: input.brand ? normalizeTurkish(input.brand) : null,
      preparationState: input.preparationState,
      source: 'user_custom',
      createdByUserId: userId,
      caloriesPer100g: input.caloriesPer100g,
      proteinPer100g: input.proteinPer100g,
      carbsPer100g: input.carbsPer100g,
      fatPer100g: input.fatPer100g,
      fiberPer100g: input.fiberPer100g ?? null,
      lastSyncedAt: new Date(),
      barcodes: input.barcode
        ? { create: { barcode: input.barcode } }
        : undefined,
      servings:
        input.servingLabel && input.servingGrams
          ? { create: { label: input.servingLabel, grams: input.servingGrams } }
          : undefined,
    },
    include: { barcodes: true, servings: true },
  });

  return serializeFood(created, false);
}

export async function getFavoriteFoods(userId: string) {
  const favorites = await prisma.favoriteFood.findMany({
    where: { userId },
    include: {
      food: {
        include: { barcodes: true, servings: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return favorites.map((f) => serializeFood(f.food, true));
}

export async function toggleFavoriteFood(userId: string, foodId: string) {
  const food = await prisma.food.findFirst({
    where: {
      id: foodId,
      OR: [{ source: 'open_food_facts' }, { createdByUserId: userId }],
    },
  });

  if (!food) {
    throw new AppError('Besin bulunamadı.', 404, 'FOOD_NOT_FOUND');
  }

  const existing = await prisma.favoriteFood.findUnique({
    where: { userId_foodId: { userId, foodId } },
  });

  if (existing) {
    await prisma.favoriteFood.delete({
      where: { userId_foodId: { userId, foodId } },
    });
    return { isFavorite: false };
  }

  await prisma.favoriteFood.create({
    data: { userId, foodId },
  });
  return { isFavorite: true };
}

export async function upsertFoodServing(
  userId: string,
  foodId: string,
  input: UpsertFoodServingInput,
) {
  const food = await prisma.food.findFirst({
    where: {
      id: foodId,
      OR: [{ source: 'open_food_facts' }, { createdByUserId: userId }],
    },
    include: { servings: true },
  });

  if (!food) {
    throw new AppError('Besin bulunamadı.', 404, 'FOOD_NOT_FOUND');
  }

  const cleanLabel = input.label.trim();
  const existing = food.servings.find(
    (s) => s.label.trim().toLowerCase() === cleanLabel.toLowerCase(),
  );

  if (existing) {
    await prisma.foodServing.update({
      where: { id: existing.id },
      data: { label: cleanLabel, grams: input.grams },
    });
  } else {
    await prisma.foodServing.create({
      data: {
        foodId: food.id,
        label: cleanLabel,
        grams: input.grams,
      },
    });
  }

  return getFoodById(userId, food.id);
}

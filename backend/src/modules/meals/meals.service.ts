import { MealType, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { round2 } from '../../utils/text';
import { calculateNutrientsForGrams } from '../nutrition/nutrition.service';
import {
  AddMealEntryInput,
  CopyMealInput,
  RepeatEntryInput,
  UpdateMealEntryInput,
} from './meals.schema';

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function parseUtcDateOnly(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function toNum(val: Prisma.Decimal | null): number | null {
  return val === null ? null : Number(val);
}

function scaleNullable(val: Prisma.Decimal | null, ratio: number): number | null {
  if (val === null) return null;
  return round2(Number(val) * ratio);
}

export async function getDailyDiary(userId: string, dateStr: string) {
  const date = parseUtcDateOnly(dateStr);

  const meals = await prisma.meal.findMany({
    where: { userId, date },
    include: {
      entries: {
        orderBy: { loggedAt: 'asc' },
      },
    },
  });

  const mealByType = new Map(meals.map((m) => [m.mealType, m]));

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;

  const formattedMeals = MEAL_ORDER.map((mealType) => {
    const meal = mealByType.get(mealType);
    const entries = (meal?.entries ?? []).map((entry) => {
      const calories = toNum(entry.caloriesSnapshot);
      const protein = toNum(entry.proteinSnapshot);
      const carbs = toNum(entry.carbsSnapshot);
      const fat = toNum(entry.fatSnapshot);

      if (calories !== null) totalCalories += calories;
      if (protein !== null) totalProtein += protein;
      if (carbs !== null) totalCarbs += carbs;
      if (fat !== null) totalFat += fat;

      return {
        id: entry.id,
        foodId: entry.foodId,
        foodName: entry.foodNameSnapshot,
        brand: entry.brandSnapshot,
        preparationState: entry.prepSnapshot,
        grams: Number(entry.grams),
        servingLabel: entry.servingLabel,
        calories,
        protein,
        carbs,
        fat,
        loggedAt: entry.loggedAt,
      };
    });

    const mealCalories = entries.reduce((acc, e) => acc + (e.calories ?? 0), 0);
    const mealProtein = entries.reduce((acc, e) => acc + (e.protein ?? 0), 0);
    const mealCarbs = entries.reduce((acc, e) => acc + (e.carbs ?? 0), 0);
    const mealFat = entries.reduce((acc, e) => acc + (e.fat ?? 0), 0);

    return {
      mealType,
      mealId: meal?.id ?? null,
      totals: {
        calories: round2(mealCalories),
        protein: round2(mealProtein),
        carbs: round2(mealCarbs),
        fat: round2(mealFat),
      },
      entries,
    };
  });

  return {
    date: dateStr,
    totals: {
      calories: round2(totalCalories),
      protein: round2(totalProtein),
      carbs: round2(totalCarbs),
      fat: round2(totalFat),
    },
    meals: formattedMeals,
  };
}

export async function addMealEntry(userId: string, input: AddMealEntryInput) {
  const food = await prisma.food.findFirst({
    where: {
      id: input.foodId,
      OR: [{ source: 'open_food_facts' }, { createdByUserId: userId }],
    },
  });

  if (!food) {
    throw new AppError('Besin bulunamadı.', 404, 'FOOD_NOT_FOUND');
  }

  const calculated = calculateNutrientsForGrams(
    {
      caloriesPer100g: toNum(food.caloriesPer100g),
      proteinPer100g: toNum(food.proteinPer100g),
      carbsPer100g: toNum(food.carbsPer100g),
      fatPer100g: toNum(food.fatPer100g),
    },
    input.grams,
  );

  const date = parseUtcDateOnly(input.date);

  const meal = await prisma.meal.upsert({
    where: {
      userId_date_mealType: {
        userId,
        date,
        mealType: input.mealType,
      },
    },
    update: {},
    create: {
      userId,
      date,
      mealType: input.mealType,
    },
  });

  const entry = await prisma.mealEntry.create({
    data: {
      mealId: meal.id,
      foodId: food.id,
      foodNameSnapshot: food.name,
      brandSnapshot: food.brand,
      prepSnapshot: food.preparationState,
      grams: input.grams,
      servingLabel: input.servingLabel || null,
      caloriesSnapshot: calculated.calories,
      proteinSnapshot: calculated.protein,
      carbsSnapshot: calculated.carbs,
      fatSnapshot: calculated.fat,
    },
  });

  return {
    id: entry.id,
    foodId: entry.foodId,
    foodName: entry.foodNameSnapshot,
    brand: entry.brandSnapshot,
    preparationState: entry.prepSnapshot,
    grams: Number(entry.grams),
    servingLabel: entry.servingLabel,
    calories: toNum(entry.caloriesSnapshot),
    protein: toNum(entry.proteinSnapshot),
    carbs: toNum(entry.carbsSnapshot),
    fat: toNum(entry.fatSnapshot),
    loggedAt: entry.loggedAt,
  };
}

export async function updateMealEntry(
  userId: string,
  entryId: string,
  input: UpdateMealEntryInput,
) {
  const existing = await prisma.mealEntry.findUnique({
    where: { id: entryId },
    include: { meal: true, food: true },
  });

  if (!existing || existing.meal.userId !== userId) {
    throw new AppError('Öğün kaydı bulunamadı.', 404, 'ENTRY_NOT_FOUND');
  }

  let targetMealId = existing.mealId;
  if (input.mealType && input.mealType !== existing.meal.mealType) {
    const targetMeal = await prisma.meal.upsert({
      where: {
        userId_date_mealType: {
          userId,
          date: existing.meal.date,
          mealType: input.mealType,
        },
      },
      update: {},
      create: {
        userId,
        date: existing.meal.date,
        mealType: input.mealType,
      },
    });
    targetMealId = targetMeal.id;
  }

  const nextGrams = input.grams ?? Number(existing.grams);
  let calories = toNum(existing.caloriesSnapshot);
  let protein = toNum(existing.proteinSnapshot);
  let carbs = toNum(existing.carbsSnapshot);
  let fat = toNum(existing.fatSnapshot);

  if (input.grams !== undefined) {
    if (existing.food) {
      const calc = calculateNutrientsForGrams(
        {
          caloriesPer100g: toNum(existing.food.caloriesPer100g),
          proteinPer100g: toNum(existing.food.proteinPer100g),
          carbsPer100g: toNum(existing.food.carbsPer100g),
          fatPer100g: toNum(existing.food.fatPer100g),
        },
        nextGrams,
      );
      calories = calc.calories;
      protein = calc.protein;
      carbs = calc.carbs;
      fat = calc.fat;
    } else {
      const ratio = nextGrams / Number(existing.grams);
      calories = scaleNullable(existing.caloriesSnapshot, ratio);
      protein = scaleNullable(existing.proteinSnapshot, ratio);
      carbs = scaleNullable(existing.carbsSnapshot, ratio);
      fat = scaleNullable(existing.fatSnapshot, ratio);
    }
  }

  const updated = await prisma.mealEntry.update({
    where: { id: entryId },
    data: {
      mealId: targetMealId,
      grams: nextGrams,
      servingLabel:
        input.servingLabel !== undefined ? input.servingLabel : existing.servingLabel,
      caloriesSnapshot: calories,
      proteinSnapshot: protein,
      carbsSnapshot: carbs,
      fatSnapshot: fat,
    },
  });

  return {
    id: updated.id,
    grams: Number(updated.grams),
    calories: toNum(updated.caloriesSnapshot),
    protein: toNum(updated.proteinSnapshot),
    carbs: toNum(updated.carbsSnapshot),
    fat: toNum(updated.fatSnapshot),
  };
}

export async function deleteMealEntry(userId: string, entryId: string) {
  const existing = await prisma.mealEntry.findUnique({
    where: { id: entryId },
    include: { meal: true },
  });

  if (!existing || existing.meal.userId !== userId) {
    throw new AppError('Öğün kaydı bulunamadı.', 404, 'ENTRY_NOT_FOUND');
  }

  await prisma.mealEntry.delete({ where: { id: entryId } });
  return { deleted: true };
}

export async function copyMeal(userId: string, input: CopyMealInput) {
  const sourceDate = parseUtcDateOnly(input.sourceDate);
  const targetDate = parseUtcDateOnly(input.targetDate);

  const sourceMeal = await prisma.meal.findUnique({
    where: {
      userId_date_mealType: {
        userId,
        date: sourceDate,
        mealType: input.sourceMealType,
      },
    },
    include: { entries: true },
  });

  if (!sourceMeal || sourceMeal.entries.length === 0) {
    throw new AppError('Kopyalanacak öğünde kayıt bulunamadı.', 404, 'SOURCE_MEAL_EMPTY');
  }

  const targetMeal = await prisma.meal.upsert({
    where: {
      userId_date_mealType: {
        userId,
        date: targetDate,
        mealType: input.targetMealType,
      },
    },
    update: {},
    create: {
      userId,
      date: targetDate,
      mealType: input.targetMealType,
    },
  });

  await prisma.mealEntry.createMany({
    data: sourceMeal.entries.map((entry) => ({
      mealId: targetMeal.id,
      foodId: entry.foodId,
      foodNameSnapshot: entry.foodNameSnapshot,
      brandSnapshot: entry.brandSnapshot,
      prepSnapshot: entry.prepSnapshot,
      grams: entry.grams,
      servingLabel: entry.servingLabel,
      caloriesSnapshot: entry.caloriesSnapshot,
      proteinSnapshot: entry.proteinSnapshot,
      carbsSnapshot: entry.carbsSnapshot,
      fatSnapshot: entry.fatSnapshot,
    })),
  });

  return { copiedCount: sourceMeal.entries.length };
}

export async function repeatMealEntry(
  userId: string,
  entryId: string,
  input: RepeatEntryInput,
) {
  const existing = await prisma.mealEntry.findUnique({
    where: { id: entryId },
    include: { meal: true },
  });

  if (!existing || existing.meal.userId !== userId) {
    throw new AppError('Tekrarlanacak öğün kaydı bulunamadı.', 404, 'ENTRY_NOT_FOUND');
  }

  const targetDate = parseUtcDateOnly(input.targetDate);
  const targetMeal = await prisma.meal.upsert({
    where: {
      userId_date_mealType: {
        userId,
        date: targetDate,
        mealType: input.targetMealType,
      },
    },
    update: {},
    create: {
      userId,
      date: targetDate,
      mealType: input.targetMealType,
    },
  });

  const created = await prisma.mealEntry.create({
    data: {
      mealId: targetMeal.id,
      foodId: existing.foodId,
      foodNameSnapshot: existing.foodNameSnapshot,
      brandSnapshot: existing.brandSnapshot,
      prepSnapshot: existing.prepSnapshot,
      grams: existing.grams,
      servingLabel: existing.servingLabel,
      caloriesSnapshot: existing.caloriesSnapshot,
      proteinSnapshot: existing.proteinSnapshot,
      carbsSnapshot: existing.carbsSnapshot,
      fatSnapshot: existing.fatSnapshot,
    },
  });

  return { id: created.id };
}

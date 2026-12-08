import { MealType } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/authMiddleware';
import { round2 } from '../../utils/text';

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

reportsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));

    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)));
    const sevenDaysStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6),
    );

    const [meals, goals, weights] = await Promise.all([
      prisma.meal.findMany({
        where: { userId, date: { gte: start } },
        include: { entries: true },
        orderBy: { date: 'asc' },
      }),
      prisma.userGoal.findUnique({ where: { userId } }),
      prisma.weightHistory.findMany({
        where: { userId, recordedAt: { gte: start } },
        orderBy: { recordedAt: 'asc' },
      }),
    ]);

    const dailyTotals = new Map<
      string,
      { calories: number; protein: number; carbs: number; fat: number }
    >();

    const mealTypeCalories: Record<MealType, number> = {
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      snack: 0,
    };

    for (const meal of meals) {
      if (meal.entries.length === 0) continue;
      const dateKey = meal.date.toISOString().slice(0, 10);
      const current = dailyTotals.get(dateKey) ?? {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
      };

      for (const entry of meal.entries) {
        const cal = entry.caloriesSnapshot ? Number(entry.caloriesSnapshot) : 0;
        const pro = entry.proteinSnapshot ? Number(entry.proteinSnapshot) : 0;
        const carb = entry.carbsSnapshot ? Number(entry.carbsSnapshot) : 0;
        const fat = entry.fatSnapshot ? Number(entry.fatSnapshot) : 0;

        current.calories += cal;
        current.protein += pro;
        current.carbs += carb;
        current.fat += fat;
        mealTypeCalories[meal.mealType] += cal;
      }

      dailyTotals.set(dateKey, current);
    }

    const activeDaysCount = dailyTotals.size;
    let sumCal = 0;
    let sumPro = 0;
    let sumCarb = 0;
    let sumFat = 0;
    let weeklySumCal = 0;
    let weeklyActiveDays = 0;
    let consistentDays = 0;

    const targetCalories = goals?.dailyCalories ?? 2000;
    const sevenDaysIso = sevenDaysStart.toISOString().slice(0, 10);

    for (const [dateKey, tot] of dailyTotals.entries()) {
      sumCal += tot.calories;
      sumPro += tot.protein;
      sumCarb += tot.carbs;
      sumFat += tot.fat;

      if (dateKey >= sevenDaysIso) {
        weeklySumCal += tot.calories;
        weeklyActiveDays += 1;
      }

      if (
        targetCalories > 0 &&
        tot.calories >= targetCalories * 0.85 &&
        tot.calories <= targetCalories * 1.15
      ) {
        consistentDays += 1;
      }
    }

    const totalMealCalories = Object.values(mealTypeCalories).reduce((a, b) => a + b, 0);
    const mealDistribution = (Object.keys(mealTypeCalories) as MealType[]).map((type) => ({
      mealType: type,
      calories: Math.round(mealTypeCalories[type]),
      percentage:
        totalMealCalories > 0
          ? Math.round((mealTypeCalories[type] / totalMealCalories) * 100)
          : 0,
    }));

    const weightChangeKg =
      weights.length >= 2
        ? round2(
            Number(weights[weights.length - 1].weightKg) - Number(weights[0].weightKg),
          )
        : null;

    res.json({
      days,
      activeDaysCount,
      averages: {
        dailyCalories: activeDaysCount > 0 ? Math.round(sumCal / activeDaysCount) : 0,
        weeklyCalories: weeklyActiveDays > 0 ? Math.round(weeklySumCal / weeklyActiveDays) : 0,
        proteinG: activeDaysCount > 0 ? round2(sumPro / activeDaysCount) : 0,
        carbsG: activeDaysCount > 0 ? round2(sumCarb / activeDaysCount) : 0,
        fatG: activeDaysCount > 0 ? round2(sumFat / activeDaysCount) : 0,
      },
      goalConsistencyPct:
        activeDaysCount > 0 ? Math.round((consistentDays / activeDaysCount) * 100) : 0,
      weightChangeKg,
      mealDistribution,
    });
  } catch (err) {
    next(err);
  }
});

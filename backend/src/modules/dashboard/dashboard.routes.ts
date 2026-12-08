import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/authMiddleware';
import { AppError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validateRequest';
import { round2 } from '../../utils/text';
import { getDailyDiary, parseUtcDateOnly } from '../meals/meals.service';
import { calculateBmrAndTdee } from '../users/users.service';
import { getWaterLogs } from '../water/water.service';

const addExerciseSchema = z.object({
  name: z.string().trim().min(2, 'Egzersiz adı en az 2 karakter olmalıdır.').max(120),
  durationMin: z.number().int().min(1).max(1440),
  caloriesBurned: z.number().int().min(1).max(5000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

function shiftDateStr(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const dateStr =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : new Date().toISOString().slice(0, 10);

    const [y, m, d] = dateStr.split('-').map(Number);
    const dayStart = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
    const dayEnd = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));

    const sevenDaysAgoStr = shiftDateStr(dateStr, -6);
    const sevenDaysStart = parseUtcDateOnly(sevenDaysAgoStr);
    const ninetyDaysStart = parseUtcDateOnly(shiftDateStr(dateStr, -90));
    const targetDayDate = parseUtcDateOnly(dateStr);

    const [user, diary, water, exercises, weekMeals, latestWeights, streakMeals] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: { goals: true, profile: true },
      }),
      getDailyDiary(userId, dateStr),
      getWaterLogs(userId, dateStr),
      prisma.exerciseLog.findMany({
        where: { userId, loggedAt: { gte: dayStart, lte: dayEnd } },
        orderBy: { loggedAt: 'desc' },
      }),
      prisma.meal.findMany({
        where: {
          userId,
          date: { gte: sevenDaysStart, lte: targetDayDate },
        },
        include: { entries: true },
      }),
      prisma.weightHistory.findMany({
        where: { userId },
        orderBy: { recordedAt: 'desc' },
        take: 2,
      }),
      prisma.meal.findMany({
        where: {
          userId,
          date: { gte: ninetyDaysStart, lte: targetDayDate },
          entries: { some: {} },
        },
        select: { date: true },
      }),
    ]);

    const goals = user?.goals ?? {
      dailyCalories: 2000,
      proteinG: 150,
      carbsG: 200,
      fatG: 65,
      dailyWaterMl: 2500,
      targetWeightKg: null,
    };

    const burned = exercises.reduce((acc, ex) => acc + ex.caloriesBurned, 0);
    const consumed = Math.round(diary.totals.calories);
    const remaining = goals.dailyCalories - consumed + burned;

    // Last 7 days calories map
    const dailyCaloriesMap = new Map<string, number>();
    for (const meal of weekMeals) {
      const key = meal.date.toISOString().slice(0, 10);
      const sum = meal.entries.reduce(
        (acc, e) => acc + (e.caloriesSnapshot ? Number(e.caloriesSnapshot) : 0),
        0,
      );
      dailyCaloriesMap.set(key, (dailyCaloriesMap.get(key) ?? 0) + sum);
    }

    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const dStr = shiftDateStr(sevenDaysAgoStr, i);
      const dt = parseUtcDateOnly(dStr);
      const label = dt.toLocaleDateString('tr-TR', {
        weekday: 'short',
        timeZone: 'UTC',
      });
      return {
        date: dStr,
        label,
        consumed: Math.round(dailyCaloriesMap.get(dStr) ?? 0),
        target: goals.dailyCalories,
      };
    });

    const currentWeight =
      latestWeights[0]
        ? Number(latestWeights[0].weightKg)
        : user?.profile?.currentWeightKg
          ? Number(user.profile.currentWeightKg)
          : null;

    const previousWeight = latestWeights[1] ? Number(latestWeights[1].weightKg) : null;
    const weightChange =
      currentWeight !== null && previousWeight !== null
        ? round2(currentWeight - previousWeight)
        : null;

    // Streak calculation (consecutive days with >= 1 meal entry)
    const activeDates = new Set(streakMeals.map((m) => m.date.toISOString().slice(0, 10)));
    let streakDays = 0;
    let cursor = activeDates.has(dateStr) ? dateStr : shiftDateStr(dateStr, -1);
    while (activeDates.has(cursor) && streakDays < 90) {
      streakDays += 1;
      cursor = shiftDateStr(cursor, -1);
    }

    // Weight goal ETA based on TDEE vs daily calorie goal
    const targetWeightKg = goals.targetWeightKg ? Number(goals.targetWeightKg) : null;
    const estimate = calculateBmrAndTdee({
      age: user?.profile?.age ?? null,
      gender: user?.profile?.gender ?? null,
      heightCm: user?.profile?.heightCm ? Number(user.profile.heightCm) : null,
      weightKg: currentWeight,
      activityLevel: user?.profile?.activityLevel ?? null,
    });

    let weightEta: {
      targetKg: number;
      remainingKg: number;
      weeklyKgChange: number;
      estimatedWeeks: number;
      estimatedDate: string;
    } | null = null;

    if (targetWeightKg !== null && currentWeight !== null && estimate) {
      const remainingKg = round2(targetWeightKg - currentWeight);
      const dailyDelta = goals.dailyCalories - estimate.tdee;
      const weeklyKgChange = round2((dailyDelta * 7) / 7700);
      if (
        Math.abs(remainingKg) >= 0.2 &&
        ((remainingKg < 0 && weeklyKgChange < -0.05) ||
          (remainingKg > 0 && weeklyKgChange > 0.05))
      ) {
        const estimatedWeeks = Math.max(1, Math.ceil(Math.abs(remainingKg) / Math.abs(weeklyKgChange)));
        weightEta = {
          targetKg: targetWeightKg,
          remainingKg,
          weeklyKgChange,
          estimatedWeeks,
          estimatedDate: shiftDateStr(dateStr, estimatedWeeks * 7),
        };
      }
    }

    res.json({
      date: dateStr,
      streakDays,
      goals: {
        dailyCalories: goals.dailyCalories,
        proteinG: goals.proteinG,
        carbsG: goals.carbsG,
        fatG: goals.fatG,
        dailyWaterMl: goals.dailyWaterMl,
        targetWeightKg,
      },
      calories: {
        target: goals.dailyCalories,
        consumed,
        burned,
        remaining,
      },
      macros: {
        protein: { consumed: diary.totals.protein, target: goals.proteinG },
        carbs: { consumed: diary.totals.carbs, target: goals.carbsG },
        fat: { consumed: diary.totals.fat, target: goals.fatG },
      },
      water: {
        consumedMl: water.totalMl,
        targetMl: goals.dailyWaterMl,
        logs: water.logs,
      },
      exercises: {
        burnedCalories: burned,
        logs: exercises,
      },
      meals: diary.meals.map((m) => ({
        mealType: m.mealType,
        calories: Math.round(m.totals.calories),
        entryCount: m.entries.length,
        entries: m.entries,
      })),
      last7Days,
      weight: {
        currentKg: currentWeight,
        changeKg: weightChange,
        eta: weightEta,
      },
    });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.post(
  '/exercises',
  validateBody(addExerciseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const loggedAt = req.body.date
        ? new Date(`${req.body.date}T12:00:00.000Z`)
        : new Date();
      const exercise = await prisma.exerciseLog.create({
        data: {
          userId: req.user!.id,
          name: req.body.name,
          durationMin: req.body.durationMin,
          caloriesBurned: req.body.caloriesBurned,
          loggedAt,
        },
      });
      res.status(201).json({ exercise });
    } catch (err) {
      next(err);
    }
  },
);

dashboardRouter.delete('/exercises/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.exerciseLog.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing || existing.userId !== req.user!.id) {
      throw new AppError('Egzersiz kaydı bulunamadı.', 404, 'EXERCISE_NOT_FOUND');
    }
    await prisma.exerciseLog.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

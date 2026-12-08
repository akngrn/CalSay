import { ActivityLevel, Gender } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/**
 * Mifflin-St Jeor BMR & TDEE estimation.
 * Returns null if required fields (age, gender, heightCm, weightKg) are missing.
 */
export function calculateBmrAndTdee(params: {
  age: number | null;
  gender: Gender | null;
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: ActivityLevel | null;
}) {
  const { age, gender, heightCm, weightKg, activityLevel } = params;
  if (!age || !gender || !heightCm || !weightKg) {
    return null;
  }

  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  let bmr: number;
  if (gender === 'male') {
    bmr = Math.round(base + 5);
  } else if (gender === 'female') {
    bmr = Math.round(base - 161);
  } else {
    bmr = Math.round(base - 78);
  }

  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel ?? 'moderate'];
  const tdee = Math.round(bmr * multiplier);
  const minSafeCalories = gender === 'male' ? 1500 : 1200;

  const buildPlan = (targetCal: number, pRatio: number, cRatio: number, fRatio: number) => {
    const calories = Math.max(minSafeCalories, Math.round(targetCal));
    return {
      calories,
      proteinG: Math.round((calories * pRatio) / 4),
      carbsG: Math.round((calories * cRatio) / 4),
      fatG: Math.round((calories * fRatio) / 9),
    };
  };

  return {
    bmr,
    tdee,
    isEstimate: true,
    minSafeCalories,
    goalPlans: {
      lose: buildPlan(tdee - 500, 0.35, 0.35, 0.3),
      maintain: buildPlan(tdee, 0.3, 0.4, 0.3),
      gain: buildPlan(tdee + 350, 0.25, 0.5, 0.25),
    },
  };
}

export async function getProfileAndGoals(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true, goals: true },
  });

  if (!user) {
    throw new AppError('Kullanıcı bulunamadı.', 404, 'USER_NOT_FOUND');
  }

  const estimate = calculateBmrAndTdee({
    age: user.profile?.age ?? null,
    gender: user.profile?.gender ?? null,
    heightCm: user.profile?.heightCm ? Number(user.profile.heightCm) : null,
    weightKg: user.profile?.currentWeightKg ? Number(user.profile.currentWeightKg) : null,
    activityLevel: user.profile?.activityLevel ?? 'moderate',
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    profile: user.profile
      ? {
          age: user.profile.age,
          gender: user.profile.gender,
          heightCm: user.profile.heightCm ? Number(user.profile.heightCm) : null,
          currentWeightKg: user.profile.currentWeightKg
            ? Number(user.profile.currentWeightKg)
            : null,
          bodyFatPct: user.profile.bodyFatPct ? Number(user.profile.bodyFatPct) : null,
          activityLevel: user.profile.activityLevel,
        }
      : null,
    goals: user.goals
      ? {
          dailyCalories: user.goals.dailyCalories,
          proteinG: user.goals.proteinG,
          carbsG: user.goals.carbsG,
          fatG: user.goals.fatG,
          targetWeightKg: user.goals.targetWeightKg
            ? Number(user.goals.targetWeightKg)
            : null,
          dailyWaterMl: user.goals.dailyWaterMl,
        }
      : null,
    estimate,
  };
}

export async function updateProfile(
  userId: string,
  input: {
    name?: string;
    age?: number | null;
    gender?: Gender | null;
    heightCm?: number | null;
    currentWeightKg?: number | null;
    bodyFatPct?: number | null;
    activityLevel?: ActivityLevel | null;
  },
) {
  await prisma.$transaction(async (tx) => {
    if (input.name) {
      await tx.user.update({
        where: { id: userId },
        data: { name: input.name },
      });
    }

    await tx.userProfile.upsert({
      where: { userId },
      update: {
        ...(input.age !== undefined ? { age: input.age } : {}),
        ...(input.gender !== undefined ? { gender: input.gender } : {}),
        ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
        ...(input.currentWeightKg !== undefined
          ? { currentWeightKg: input.currentWeightKg }
          : {}),
        ...(input.bodyFatPct !== undefined ? { bodyFatPct: input.bodyFatPct } : {}),
        ...(input.activityLevel !== undefined ? { activityLevel: input.activityLevel } : {}),
      },
      create: {
        userId,
        age: input.age ?? null,
        gender: input.gender ?? null,
        heightCm: input.heightCm ?? null,
        currentWeightKg: input.currentWeightKg ?? null,
        bodyFatPct: input.bodyFatPct ?? null,
        activityLevel: input.activityLevel ?? 'moderate',
      },
    });
  });

  return getProfileAndGoals(userId);
}

export async function updateGoals(
  userId: string,
  input: {
    dailyCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    targetWeightKg?: number | null;
    dailyWaterMl?: number;
  },
) {
  const profile = await prisma.userProfile.findUnique({ where: { userId } });
  const minSafe = profile?.gender === 'male' ? 1500 : 1200;

  if (input.dailyCalories < minSafe) {
    throw new AppError(
      `Sağlıklı ve sürdürülebilir beslenme için günlük kalori hedefiniz en az ${minSafe} kcal olmalıdır.`,
      400,
      'UNSAFE_CALORIE_GOAL',
    );
  }

  await prisma.userGoal.upsert({
    where: { userId },
    update: {
      dailyCalories: input.dailyCalories,
      proteinG: input.proteinG,
      carbsG: input.carbsG,
      fatG: input.fatG,
      ...(input.targetWeightKg !== undefined ? { targetWeightKg: input.targetWeightKg } : {}),
      ...(input.dailyWaterMl !== undefined ? { dailyWaterMl: input.dailyWaterMl } : {}),
    },
    create: {
      userId,
      dailyCalories: input.dailyCalories,
      proteinG: input.proteinG,
      carbsG: input.carbsG,
      fatG: input.fatG,
      targetWeightKg: input.targetWeightKg ?? null,
      dailyWaterMl: input.dailyWaterMl ?? 2500,
    },
  });

  return getProfileAndGoals(userId);
}

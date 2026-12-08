import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/authMiddleware';
import { AppError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validateRequest';
import { round2 } from '../../utils/text';
import { calculateNutrientsForGrams } from '../nutrition/nutrition.service';
import { mealTypeEnum } from '../meals/meals.schema';
import { parseUtcDateOnly } from '../meals/meals.service';

const createRecipeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional().nullable(),
  servingsCount: z.number().int().min(1).max(100).default(1),
  ingredients: z
    .array(
      z.object({
        foodId: z.string().uuid(),
        grams: z.number().positive().max(10000),
      }),
    )
    .min(1, 'En az bir malzeme eklemelisiniz.'),
});

const logRecipeSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: mealTypeEnum,
  servings: z.number().positive().max(50).default(1),
});

export const recipesRouter = Router();
recipesRouter.use(requireAuth);

recipesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const recipes = await prisma.customRecipe.findMany({
      where: { userId: req.user!.id },
      include: {
        ingredients: {
          include: { food: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = recipes.map((r) => {
      let totalCalories = 0;
      let totalProtein = 0;
      let totalCarbs = 0;
      let totalFat = 0;

      for (const ing of r.ingredients) {
        const calc = calculateNutrientsForGrams(
          {
            caloriesPer100g: ing.food.caloriesPer100g ? Number(ing.food.caloriesPer100g) : null,
            proteinPer100g: ing.food.proteinPer100g ? Number(ing.food.proteinPer100g) : null,
            carbsPer100g: ing.food.carbsPer100g ? Number(ing.food.carbsPer100g) : null,
            fatPer100g: ing.food.fatPer100g ? Number(ing.food.fatPer100g) : null,
          },
          Number(ing.grams),
        );
        totalCalories += calc.calories ?? 0;
        totalProtein += calc.protein ?? 0;
        totalCarbs += calc.carbs ?? 0;
        totalFat += calc.fat ?? 0;
      }

      return {
        id: r.id,
        name: r.name,
        description: r.description,
        servingsCount: r.servingsCount,
        totalGrams: Number(r.totalGrams),
        perServing: {
          calories: round2(totalCalories / r.servingsCount),
          protein: round2(totalProtein / r.servingsCount),
          carbs: round2(totalCarbs / r.servingsCount),
          fat: round2(totalFat / r.servingsCount),
        },
        ingredients: r.ingredients.map((i) => ({
          id: i.id,
          foodId: i.foodId,
          foodName: i.food.name,
          grams: Number(i.grams),
        })),
      };
    });

    res.json({ recipes: formatted });
  } catch (err) {
    next(err);
  }
});

recipesRouter.post(
  '/',
  validateBody(createRecipeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const totalGrams = req.body.ingredients.reduce(
        (acc: number, i: { grams: number }) => acc + i.grams,
        0,
      );

      const recipe = await prisma.customRecipe.create({
        data: {
          userId,
          name: req.body.name,
          description: req.body.description || null,
          servingsCount: req.body.servingsCount,
          totalGrams,
          ingredients: {
            create: req.body.ingredients.map((i: { foodId: string; grams: number }) => ({
              foodId: i.foodId,
              grams: i.grams,
            })),
          },
        },
      });

      res.status(201).json({ recipe });
    } catch (err) {
      next(err);
    }
  },
);

recipesRouter.post(
  '/:id/log',
  validateBody(logRecipeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const recipe = await prisma.customRecipe.findUnique({
        where: { id: String(req.params.id) },
        include: { ingredients: { include: { food: true } } },
      });

      if (!recipe || recipe.userId !== userId) {
        throw new AppError('Tarif bulunamadı.', 404, 'RECIPE_NOT_FOUND');
      }

      let totalCal = 0;
      let totalPro = 0;
      let totalCarb = 0;
      let totalFat = 0;

      for (const ing of recipe.ingredients) {
        const calc = calculateNutrientsForGrams(
          {
            caloriesPer100g: ing.food.caloriesPer100g ? Number(ing.food.caloriesPer100g) : null,
            proteinPer100g: ing.food.proteinPer100g ? Number(ing.food.proteinPer100g) : null,
            carbsPer100g: ing.food.carbsPer100g ? Number(ing.food.carbsPer100g) : null,
            fatPer100g: ing.food.fatPer100g ? Number(ing.food.fatPer100g) : null,
          },
          Number(ing.grams),
        );
        totalCal += calc.calories ?? 0;
        totalPro += calc.protein ?? 0;
        totalCarb += calc.carbs ?? 0;
        totalFat += calc.fat ?? 0;
      }

      const ratio = req.body.servings / recipe.servingsCount;
      const grams = round2(Number(recipe.totalGrams) * ratio);
      const date = parseUtcDateOnly(req.body.date);

      const meal = await prisma.meal.upsert({
        where: {
          userId_date_mealType: {
            userId,
            date,
            mealType: req.body.mealType,
          },
        },
        update: {},
        create: { userId, date, mealType: req.body.mealType },
      });

      const entry = await prisma.mealEntry.create({
        data: {
          mealId: meal.id,
          foodNameSnapshot: recipe.name,
          brandSnapshot: 'Özel Tarif',
          prepSnapshot: 'prepared',
          grams,
          servingLabel: `${req.body.servings} porsiyon`,
          caloriesSnapshot: round2(totalCal * ratio),
          proteinSnapshot: round2(totalPro * ratio),
          carbsSnapshot: round2(totalCarb * ratio),
          fatSnapshot: round2(totalFat * ratio),
        },
      });

      res.status(201).json({ entry });
    } catch (err) {
      next(err);
    }
  },
);

recipesRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.customRecipe.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing || existing.userId !== req.user!.id) {
      throw new AppError('Tarif bulunamadı.', 404, 'RECIPE_NOT_FOUND');
    }
    await prisma.customRecipe.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

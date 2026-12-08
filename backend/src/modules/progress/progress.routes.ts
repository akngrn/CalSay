import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/authMiddleware';
import { AppError } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validateRequest';
import { round2 } from '../../utils/text';

const addWeightSchema = z.object({
  weightKg: z.number().min(25).max(400),
  note: z.string().trim().max(200).optional().nullable(),
  recordedAt: z.string().datetime().optional(),
});

const addMeasurementSchema = z.object({
  waistCm: z.number().min(30).max(250).nullable().optional(),
  hipCm: z.number().min(40).max(250).nullable().optional(),
  chestCm: z.number().min(40).max(250).nullable().optional(),
  bodyFatPct: z.number().min(2).max(70).nullable().optional(),
  recordedAt: z.string().datetime().optional(),
});

function getRangeStart(range: string): Date | null {
  const now = new Date();
  switch (range) {
    case '7d':
      return new Date(now.getTime() - 7 * 86400_000);
    case '30d':
      return new Date(now.getTime() - 30 * 86400_000);
    case '3m':
      return new Date(now.getTime() - 90 * 86400_000);
    case '6m':
      return new Date(now.getTime() - 180 * 86400_000);
    default:
      return null;
  }
}

export const progressRouter = Router();
progressRouter.use(requireAuth);

progressRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const range = typeof req.query.range === 'string' ? req.query.range : '30d';
    const since = getRangeStart(range);

    const [allWeights, filteredWeights, measurements, goals] = await Promise.all([
      prisma.weightHistory.findMany({
        where: { userId },
        orderBy: { recordedAt: 'asc' },
      }),
      prisma.weightHistory.findMany({
        where: {
          userId,
          ...(since ? { recordedAt: { gte: since } } : {}),
        },
        orderBy: { recordedAt: 'asc' },
      }),
      prisma.bodyMeasurement.findMany({
        where: {
          userId,
          ...(since ? { recordedAt: { gte: since } } : {}),
        },
        orderBy: { recordedAt: 'desc' },
      }),
      prisma.userGoal.findUnique({ where: { userId } }),
    ]);

    const startWeight = allWeights[0] ? Number(allWeights[0].weightKg) : null;
    const currentWeight =
      allWeights.length > 0 ? Number(allWeights[allWeights.length - 1].weightKg) : null;
    const totalChange =
      startWeight !== null && currentWeight !== null
        ? round2(currentWeight - startWeight)
        : null;

    const latestMeasurement = measurements[0] ?? null;

    res.json({
      range,
      summary: {
        startWeightKg: startWeight,
        currentWeightKg: currentWeight,
        targetWeightKg: goals?.targetWeightKg ? Number(goals.targetWeightKg) : null,
        totalChangeKg: totalChange,
        latestMeasurement: latestMeasurement
          ? {
              waistCm: latestMeasurement.waistCm ? Number(latestMeasurement.waistCm) : null,
              hipCm: latestMeasurement.hipCm ? Number(latestMeasurement.hipCm) : null,
              chestCm: latestMeasurement.chestCm ? Number(latestMeasurement.chestCm) : null,
              bodyFatPct: latestMeasurement.bodyFatPct
                ? Number(latestMeasurement.bodyFatPct)
                : null,
              recordedAt: latestMeasurement.recordedAt,
            }
          : null,
      },
      weightSeries: filteredWeights.map((w) => ({
        id: w.id,
        weightKg: Number(w.weightKg),
        note: w.note,
        recordedAt: w.recordedAt,
        dateLabel: w.recordedAt.toLocaleDateString('tr-TR', {
          day: '2-digit',
          month: 'short',
        }),
      })),
      measurements: measurements.map((m) => ({
        id: m.id,
        waistCm: m.waistCm ? Number(m.waistCm) : null,
        hipCm: m.hipCm ? Number(m.hipCm) : null,
        chestCm: m.chestCm ? Number(m.chestCm) : null,
        bodyFatPct: m.bodyFatPct ? Number(m.bodyFatPct) : null,
        recordedAt: m.recordedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

progressRouter.post(
  '/weight',
  validateBody(addWeightSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const recordedAt = req.body.recordedAt ? new Date(req.body.recordedAt) : new Date();

      const record = await prisma.$transaction(async (tx) => {
        const created = await tx.weightHistory.create({
          data: {
            userId,
            weightKg: req.body.weightKg,
            note: req.body.note || null,
            recordedAt,
          },
        });

        await tx.userProfile.upsert({
          where: { userId },
          update: { currentWeightKg: req.body.weightKg },
          create: { userId, currentWeightKg: req.body.weightKg },
        });

        return created;
      });

      res.status(201).json({
        record: {
          id: record.id,
          weightKg: Number(record.weightKg),
          note: record.note,
          recordedAt: record.recordedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

progressRouter.delete('/weight/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.weightHistory.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing || existing.userId !== req.user!.id) {
      throw new AppError('Kilo kaydı bulunamadı.', 404, 'WEIGHT_NOT_FOUND');
    }
    await prisma.weightHistory.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

progressRouter.post(
  '/measurements',
  validateBody(addMeasurementSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const { waistCm, hipCm, chestCm, bodyFatPct, recordedAt } = req.body;
      if (
        waistCm == null &&
        hipCm == null &&
        chestCm == null &&
        bodyFatPct == null
      ) {
        throw new AppError('En az bir ölçüm alanı girilmelidir.', 400, 'EMPTY_MEASUREMENT');
      }

      const record = await prisma.bodyMeasurement.create({
        data: {
          userId,
          waistCm: waistCm ?? null,
          hipCm: hipCm ?? null,
          chestCm: chestCm ?? null,
          bodyFatPct: bodyFatPct ?? null,
          recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
        },
      });

      if (bodyFatPct !== undefined && bodyFatPct !== null) {
        await prisma.userProfile.upsert({
          where: { userId },
          update: { bodyFatPct },
          create: { userId, bodyFatPct },
        });
      }

      res.status(201).json({ record });
    } catch (err) {
      next(err);
    }
  },
);

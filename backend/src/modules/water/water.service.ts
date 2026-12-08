import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';

function dayRangeUtc(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  const end = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));
  return { start, end };
}

export async function getWaterLogs(userId: string, dateStr: string) {
  const { start, end } = dayRangeUtc(dateStr);
  const logs = await prisma.waterLog.findMany({
    where: {
      userId,
      loggedAt: { gte: start, lte: end },
    },
    orderBy: { loggedAt: 'desc' },
  });

  const totalMl = logs.reduce((acc, log) => acc + log.amountMl, 0);
  return { totalMl, logs };
}

export async function addWaterLog(userId: string, amountMl: number, dateStr?: string) {
  const loggedAt = dateStr
    ? new Date(`${dateStr}T12:00:00.000Z`)
    : new Date();

  return prisma.waterLog.create({
    data: {
      userId,
      amountMl,
      loggedAt,
    },
  });
}

export async function deleteWaterLog(userId: string, logId: string) {
  const existing = await prisma.waterLog.findUnique({ where: { id: logId } });
  if (!existing || existing.userId !== userId) {
    throw new AppError('Su kaydı bulunamadı.', 404, 'WATER_LOG_NOT_FOUND');
  }
  await prisma.waterLog.delete({ where: { id: logId } });
  return { deleted: true };
}

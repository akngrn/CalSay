import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateBody } from '../../middleware/validateRequest';
import { addWaterSchema } from './water.schema';
import { addWaterLog, deleteWaterLog, getWaterLogs } from './water.service';

export const waterRouter = Router();
waterRouter.use(requireAuth);

waterRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const date =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : new Date().toISOString().slice(0, 10);
    const data = await getWaterLogs(req.user!.id, date);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

waterRouter.post('/', validateBody(addWaterSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const log = await addWaterLog(req.user!.id, req.body.amountMl, req.body.date);
    res.status(201).json({ log });
  } catch (err) {
    next(err);
  }
});

waterRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await deleteWaterLog(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateBody } from '../../middleware/validateRequest';
import {
  addMealEntryController,
  copyMealController,
  deleteMealEntryController,
  getDailyDiaryController,
  repeatMealEntryController,
  updateMealEntryController,
} from './meals.controller';
import {
  addMealEntrySchema,
  copyMealSchema,
  repeatEntrySchema,
  updateMealEntrySchema,
} from './meals.schema';

export const mealsRouter = Router();

mealsRouter.use(requireAuth);

mealsRouter.get('/diary', getDailyDiaryController);
mealsRouter.post('/entries', validateBody(addMealEntrySchema), addMealEntryController);
mealsRouter.patch('/entries/:entryId', validateBody(updateMealEntrySchema), updateMealEntryController);
mealsRouter.delete('/entries/:entryId', deleteMealEntryController);
mealsRouter.post('/copy', validateBody(copyMealSchema), copyMealController);
mealsRouter.post('/entries/:entryId/repeat', validateBody(repeatEntrySchema), repeatMealEntryController);

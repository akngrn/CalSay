import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateBody } from '../../middleware/validateRequest';
import { updateGoalsSchema, updateProfileSchema } from './users.schema';
import { getProfileAndGoals, updateGoals, updateProfile } from './users.service';

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await getProfileAndGoals(req.user!.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

usersRouter.patch(
  '/profile',
  validateBody(updateProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await updateProfile(req.user!.id, req.body);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.patch(
  '/goals',
  validateBody(updateGoalsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await updateGoals(req.user!.id, req.body);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

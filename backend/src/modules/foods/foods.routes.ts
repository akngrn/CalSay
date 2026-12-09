import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateBody } from '../../middleware/validateRequest';
import {
  analyzeFoodImageController,
  createCustomFoodController,
  getFavoritesController,
  getFoodByBarcodeController,
  getFoodByIdController,
  searchFoodsController,
  toggleFavoriteController,
  upsertFoodServingController,
} from './foods.controller';
import {
  analyzeFoodImageSchema,
  createCustomFoodSchema,
  upsertFoodServingSchema,
} from './foods.schema';

export const foodsRouter = Router();

const visionRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip || 'anonymous',
  message: {
    error: {
      message: 'Çok fazla görsel tarama isteği gönderildi. Lütfen biraz sonra tekrar deneyin.',
      code: 'AI_RATE_LIMIT',
    },
  },
});

foodsRouter.use(requireAuth);

foodsRouter.get('/search', searchFoodsController);
foodsRouter.get('/favorites', getFavoritesController);
foodsRouter.get('/barcode/:barcode', getFoodByBarcodeController);
foodsRouter.post(
  '/analyze-image',
  visionRateLimiter,
  validateBody(analyzeFoodImageSchema),
  analyzeFoodImageController,
);
foodsRouter.post('/custom', validateBody(createCustomFoodSchema), createCustomFoodController);
foodsRouter.get('/:id', getFoodByIdController);
foodsRouter.post('/:id/favorite', toggleFavoriteController);
foodsRouter.post('/:id/servings', validateBody(upsertFoodServingSchema), upsertFoodServingController);

import { Router } from 'express';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateBody } from '../../middleware/validateRequest';
import {
  createCustomFoodController,
  getFavoritesController,
  getFoodByBarcodeController,
  getFoodByIdController,
  searchFoodsController,
  toggleFavoriteController,
  upsertFoodServingController,
} from './foods.controller';
import { createCustomFoodSchema, upsertFoodServingSchema } from './foods.schema';

export const foodsRouter = Router();

foodsRouter.use(requireAuth);

foodsRouter.get('/search', searchFoodsController);
foodsRouter.get('/favorites', getFavoritesController);
foodsRouter.get('/barcode/:barcode', getFoodByBarcodeController);
foodsRouter.post('/custom', validateBody(createCustomFoodSchema), createCustomFoodController);
foodsRouter.get('/:id', getFoodByIdController);
foodsRouter.post('/:id/favorite', toggleFavoriteController);
foodsRouter.post('/:id/servings', validateBody(upsertFoodServingSchema), upsertFoodServingController);

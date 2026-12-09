import { NextFunction, Request, Response } from 'express';
import {
  createCustomFood,
  findFoodByBarcode,
  getFavoriteFoods,
  getFoodById,
  searchFoods,
  toggleFavoriteFood,
  upsertFoodServing,
} from './foods.service';
import { analyzeFoodImage } from './foodVision.service';

export async function searchFoodsController(req: Request, res: Response, next: NextFunction) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(30, Math.max(1, Number(req.query.pageSize) || 20));
    const result = await searchFoods(req.user!.id, q, page, pageSize);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getFoodByIdController(req: Request, res: Response, next: NextFunction) {
  try {
    const food = await getFoodById(req.user!.id, String(req.params.id));
    res.json({ food });
  } catch (err) {
    next(err);
  }
}

export async function getFoodByBarcodeController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await findFoodByBarcode(req.user!.id, String(req.params.barcode));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function createCustomFoodController(req: Request, res: Response, next: NextFunction) {
  try {
    const food = await createCustomFood(req.user!.id, req.body);
    res.status(201).json({ food });
  } catch (err) {
    next(err);
  }
}

export async function getFavoritesController(req: Request, res: Response, next: NextFunction) {
  try {
    const items = await getFavoriteFoods(req.user!.id);
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function toggleFavoriteController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await toggleFavoriteFood(req.user!.id, String(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function upsertFoodServingController(req: Request, res: Response, next: NextFunction) {
  try {
    const food = await upsertFoodServing(req.user!.id, String(req.params.id), req.body);
    res.json({ food });
  } catch (err) {
    next(err);
  }
}

export async function analyzeFoodImageController(req: Request, res: Response, next: NextFunction) {
  try {
    const analysis = await analyzeFoodImage(req.body);
    res.json({ analysis });
  } catch (err) {
    next(err);
  }
}

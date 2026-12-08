import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import {
  addMealEntry,
  copyMeal,
  deleteMealEntry,
  getDailyDiary,
  repeatMealEntry,
  updateMealEntry,
} from './meals.service';

export async function getDailyDiaryController(req: Request, res: Response, next: NextFunction) {
  try {
    const date =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : new Date().toISOString().slice(0, 10);

    const diary = await getDailyDiary(req.user!.id, date);
    res.json(diary);
  } catch (err) {
    next(err);
  }
}

export async function addMealEntryController(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await addMealEntry(req.user!.id, req.body);
    res.status(201).json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function updateMealEntryController(req: Request, res: Response, next: NextFunction) {
  try {
    const entry = await updateMealEntry(req.user!.id, String(req.params.entryId), req.body);
    res.json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function deleteMealEntryController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await deleteMealEntry(req.user!.id, String(req.params.entryId));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function copyMealController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await copyMeal(req.user!.id, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function repeatMealEntryController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.params.entryId) {
      throw new AppError('Kayıt kimliği gereklidir.', 400);
    }
    const result = await repeatMealEntry(req.user!.id, String(req.params.entryId), req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

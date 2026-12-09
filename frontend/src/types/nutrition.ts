export type PreparationState = 'raw' | 'cooked' | 'prepared';
export type FoodSource = 'open_food_facts' | 'usda' | 'fatsecret' | 'user_custom';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodServing {
  id: string;
  label: string;
  grams: number;
}

export interface FoodItem {
  id: string;
  name: string;
  brand: string | null;
  preparationState: PreparationState;
  source: FoodSource;
  externalId: string | null;
  imageUrl: string | null;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  fiberPer100g: number | null;
  lastSyncedAt: string | null;
  barcodes: string[];
  servings: FoodServing[];
  isFavorite: boolean;
}

export interface MealEntryItem {
  id: string;
  foodId: string | null;
  foodName: string;
  brand: string | null;
  preparationState: PreparationState;
  grams: number;
  servingLabel: string | null;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  loggedAt: string;
}

export interface MealSection {
  mealType: MealType;
  mealId: string | null;
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  entries: MealEntryItem[];
}

export interface DailyDiary {
  date: string;
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  meals: MealSection[];
}

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Kahvaltı',
  lunch: 'Öğle Yemeği',
  dinner: 'Akşam Yemeği',
  snack: 'Atıştırmalık',
};

export const PREP_LABELS: Record<PreparationState, string> = {
  raw: 'Çiğ',
  cooked: 'Pişmiş',
  prepared: 'Hazır',
};

export function formatNutrient(value: number | null, suffix = ''): string {
  if (value === null || Number.isNaN(value)) {
    return '—';
  }
  return `${Math.round(value * 10) / 10}${suffix}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

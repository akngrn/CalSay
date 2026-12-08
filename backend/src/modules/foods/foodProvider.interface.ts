import { PreparationState } from '@prisma/client';

export interface ExternalFoodItem {
  externalId: string;
  barcode: string | null;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  preparationState: PreparationState;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  fiberPer100g: number | null;
  servingGrams: number | null;
  servingLabel: string | null;
}

export interface ExternalSearchResult {
  items: ExternalFoodItem[];
  totalCount: number;
  providerUnavailable: boolean;
}

export interface FoodDataProvider {
  readonly providerName: string;
  search(query: string, page: number, pageSize: number): Promise<ExternalSearchResult>;
  findByBarcode(barcode: string): Promise<{ item: ExternalFoodItem | null; providerUnavailable: boolean }>;
}

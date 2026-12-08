import { PreparationState } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { normalizeTurkish } from '../../utils/text';

export interface WholeFoodSeed {
  slug: string;
  name: string;
  categoryLabel: string;
  preparationState: PreparationState;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
  servingLabel: string;
  servingGrams: number;
}

export const WHOLE_FOODS_PREFIX = 'calsay_produce_';

// 100 g bazlı besin değerleri (USDA / TürKomp standart değerleri)
export const WHOLE_FOODS_CATALOG: WholeFoodSeed[] = [
  // Sebzeler
  { slug: 'domates', name: 'Domates', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 18, proteinPer100g: 0.9, carbsPer100g: 3.9, fatPer100g: 0.2, fiberPer100g: 1.2, servingLabel: '1 adet', servingGrams: 120 },
  { slug: 'ceri-domates', name: 'Çeri Domates', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 18, proteinPer100g: 0.9, carbsPer100g: 3.9, fatPer100g: 0.2, fiberPer100g: 1.2, servingLabel: '1 adet', servingGrams: 15 },
  { slug: 'yesil-sivri-biber', name: 'Yeşil Sivri Biber', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 20, proteinPer100g: 0.9, carbsPer100g: 4.6, fatPer100g: 0.2, fiberPer100g: 1.7, servingLabel: '1 adet', servingGrams: 30 },
  { slug: 'carliston-biber', name: 'Çarliston Biber', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 20, proteinPer100g: 0.9, carbsPer100g: 4.6, fatPer100g: 0.2, fiberPer100g: 1.7, servingLabel: '1 adet', servingGrams: 45 },
  { slug: 'kapya-biber', name: 'Kırmızı Kapya Biber', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 31, proteinPer100g: 1.0, carbsPer100g: 6.0, fatPer100g: 0.3, fiberPer100g: 2.1, servingLabel: '1 adet', servingGrams: 90 },
  { slug: 'dolmalik-biber', name: 'Dolmalık Biber', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 20, proteinPer100g: 0.9, carbsPer100g: 4.6, fatPer100g: 0.2, fiberPer100g: 1.7, servingLabel: '1 adet', servingGrams: 120 },
  { slug: 'salatalik', name: 'Salatalık', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 15, proteinPer100g: 0.7, carbsPer100g: 3.6, fatPer100g: 0.1, fiberPer100g: 0.5, servingLabel: '1 adet', servingGrams: 100 },
  { slug: 'kuru-sogan', name: 'Kuru Soğan', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 40, proteinPer100g: 1.1, carbsPer100g: 9.3, fatPer100g: 0.1, fiberPer100g: 1.7, servingLabel: '1 adet', servingGrams: 110 },
  { slug: 'taze-sogan', name: 'Taze Soğan', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 32, proteinPer100g: 1.8, carbsPer100g: 7.3, fatPer100g: 0.2, fiberPer100g: 2.6, servingLabel: '1 dal', servingGrams: 15 },
  { slug: 'sarimsak', name: 'Sarımsak', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 149, proteinPer100g: 6.4, carbsPer100g: 33.1, fatPer100g: 0.5, fiberPer100g: 2.1, servingLabel: '1 diş', servingGrams: 4 },
  { slug: 'patates', name: 'Patates', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 77, proteinPer100g: 2.0, carbsPer100g: 17.5, fatPer100g: 0.1, fiberPer100g: 2.2, servingLabel: '1 adet', servingGrams: 150 },
  { slug: 'haslanmis-patates', name: 'Haşlanmış Patates', categoryLabel: 'Sebze', preparationState: 'cooked', caloriesPer100g: 87, proteinPer100g: 1.9, carbsPer100g: 20.1, fatPer100g: 0.1, fiberPer100g: 1.8, servingLabel: '1 adet', servingGrams: 150 },
  { slug: 'havuc', name: 'Havuç', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 41, proteinPer100g: 0.9, carbsPer100g: 9.6, fatPer100g: 0.2, fiberPer100g: 2.8, servingLabel: '1 adet', servingGrams: 80 },
  { slug: 'ispanak', name: 'Ispanak', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 23, proteinPer100g: 2.9, carbsPer100g: 3.6, fatPer100g: 0.4, fiberPer100g: 2.2, servingLabel: '1 porsiyon', servingGrams: 100 },
  { slug: 'brokoli', name: 'Brokoli', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 34, proteinPer100g: 2.8, carbsPer100g: 6.6, fatPer100g: 0.4, fiberPer100g: 2.6, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'karnabahar', name: 'Karnabahar', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 25, proteinPer100g: 1.9, carbsPer100g: 5.0, fatPer100g: 0.3, fiberPer100g: 2.0, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'kabak', name: 'Sakız Kabak', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 17, proteinPer100g: 1.2, carbsPer100g: 3.1, fatPer100g: 0.3, fiberPer100g: 1.0, servingLabel: '1 adet', servingGrams: 180 },
  { slug: 'patlican', name: 'Patlıcan', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 25, proteinPer100g: 1.0, carbsPer100g: 5.9, fatPer100g: 0.2, fiberPer100g: 3.0, servingLabel: '1 adet', servingGrams: 200 },
  { slug: 'marul', name: 'Marul / Kıvırcık', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 15, proteinPer100g: 1.4, carbsPer100g: 2.9, fatPer100g: 0.2, fiberPer100g: 1.3, servingLabel: '1 kase', servingGrams: 60 },
  { slug: 'roka', name: 'Roka', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 25, proteinPer100g: 2.6, carbsPer100g: 3.7, fatPer100g: 0.7, fiberPer100g: 1.6, servingLabel: '1 kase', servingGrams: 40 },
  { slug: 'maydanoz', name: 'Maydanoz', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 36, proteinPer100g: 3.0, carbsPer100g: 6.3, fatPer100g: 0.8, fiberPer100g: 3.3, servingLabel: '1 tutam', servingGrams: 15 },
  { slug: 'mantar', name: 'Kültür Mantarı', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 22, proteinPer100g: 3.1, carbsPer100g: 3.3, fatPer100g: 0.3, fiberPer100g: 1.0, servingLabel: '1 adet', servingGrams: 20 },
  { slug: 'taze-fasulye', name: 'Taze Fasulye', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 31, proteinPer100g: 1.8, carbsPer100g: 7.0, fatPer100g: 0.2, fiberPer100g: 2.7, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'bezelye', name: 'Taze Bezelye', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 81, proteinPer100g: 5.4, carbsPer100g: 14.5, fatPer100g: 0.4, fiberPer100g: 5.1, servingLabel: '1 porsiyon', servingGrams: 100 },
  { slug: 'kirmizi-lahana', name: 'Kırmızı Lahana', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 31, proteinPer100g: 1.4, carbsPer100g: 7.4, fatPer100g: 0.2, fiberPer100g: 2.1, servingLabel: '1 kase', servingGrams: 80 },
  { slug: 'turp', name: 'Kırmızı Turp', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 16, proteinPer100g: 0.7, carbsPer100g: 3.4, fatPer100g: 0.1, fiberPer100g: 1.6, servingLabel: '1 adet', servingGrams: 40 },
  { slug: 'pancar', name: 'Kırmızı Pancar', categoryLabel: 'Taze Sebze', preparationState: 'raw', caloriesPer100g: 43, proteinPer100g: 1.6, carbsPer100g: 9.6, fatPer100g: 0.2, fiberPer100g: 2.8, servingLabel: '1 adet', servingGrams: 130 },
  { slug: 'haslanmis-misir', name: 'Haşlanmış Mısır', categoryLabel: 'Sebze', preparationState: 'cooked', caloriesPer100g: 96, proteinPer100g: 3.4, carbsPer100g: 21.0, fatPer100g: 1.5, fiberPer100g: 2.4, servingLabel: '1 koçan', servingGrams: 150 },

  // Meyveler
  { slug: 'muz', name: 'Muz', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 89, proteinPer100g: 1.1, carbsPer100g: 22.8, fatPer100g: 0.3, fiberPer100g: 2.6, servingLabel: '1 adet', servingGrams: 120 },
  { slug: 'elma', name: 'Elma', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 52, proteinPer100g: 0.3, carbsPer100g: 13.8, fatPer100g: 0.2, fiberPer100g: 2.4, servingLabel: '1 adet', servingGrams: 150 },
  { slug: 'yesil-elma', name: 'Yeşil Elma', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 58, proteinPer100g: 0.4, carbsPer100g: 13.6, fatPer100g: 0.2, fiberPer100g: 2.8, servingLabel: '1 adet', servingGrams: 150 },
  { slug: 'portakal', name: 'Portakal', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 47, proteinPer100g: 0.9, carbsPer100g: 11.8, fatPer100g: 0.1, fiberPer100g: 2.4, servingLabel: '1 adet', servingGrams: 180 },
  { slug: 'mandalina', name: 'Mandalina', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 53, proteinPer100g: 0.8, carbsPer100g: 13.3, fatPer100g: 0.3, fiberPer100g: 1.8, servingLabel: '1 adet', servingGrams: 80 },
  { slug: 'armut', name: 'Armut', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 57, proteinPer100g: 0.4, carbsPer100g: 15.2, fatPer100g: 0.1, fiberPer100g: 3.1, servingLabel: '1 adet', servingGrams: 170 },
  { slug: 'cilek', name: 'Çilek', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 32, proteinPer100g: 0.7, carbsPer100g: 7.7, fatPer100g: 0.3, fiberPer100g: 2.0, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'kiraz', name: 'Kiraz', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 63, proteinPer100g: 1.1, carbsPer100g: 16.0, fatPer100g: 0.2, fiberPer100g: 2.1, servingLabel: '1 porsiyon', servingGrams: 120 },
  { slug: 'uzum', name: 'Üzüm', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 69, proteinPer100g: 0.7, carbsPer100g: 18.1, fatPer100g: 0.2, fiberPer100g: 0.9, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'karpuz', name: 'Karpuz', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 30, proteinPer100g: 0.6, carbsPer100g: 7.6, fatPer100g: 0.2, fiberPer100g: 0.4, servingLabel: '1 dilim', servingGrams: 250 },
  { slug: 'kavun', name: 'Kavun', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 34, proteinPer100g: 0.8, carbsPer100g: 8.2, fatPer100g: 0.2, fiberPer100g: 0.9, servingLabel: '1 dilim', servingGrams: 200 },
  { slug: 'seftali', name: 'Şeftali', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 39, proteinPer100g: 0.9, carbsPer100g: 9.5, fatPer100g: 0.3, fiberPer100g: 1.5, servingLabel: '1 adet', servingGrams: 150 },
  { slug: 'nektarin', name: 'Nektarin', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 44, proteinPer100g: 1.1, carbsPer100g: 10.6, fatPer100g: 0.3, fiberPer100g: 1.7, servingLabel: '1 adet', servingGrams: 140 },
  { slug: 'kayisi', name: 'Kayısı', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 48, proteinPer100g: 1.4, carbsPer100g: 11.1, fatPer100g: 0.4, fiberPer100g: 2.0, servingLabel: '1 adet', servingGrams: 35 },
  { slug: 'kuru-kayisi', name: 'Kuru Kayısı', categoryLabel: 'Kuru Meyve', preparationState: 'prepared', caloriesPer100g: 241, proteinPer100g: 3.4, carbsPer100g: 62.6, fatPer100g: 0.5, fiberPer100g: 7.3, servingLabel: '1 adet', servingGrams: 8 },
  { slug: 'erik', name: 'Erik', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 46, proteinPer100g: 0.7, carbsPer100g: 11.4, fatPer100g: 0.3, fiberPer100g: 1.4, servingLabel: '1 adet', servingGrams: 30 },
  { slug: 'kivi', name: 'Kivi', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 61, proteinPer100g: 1.1, carbsPer100g: 14.7, fatPer100g: 0.5, fiberPer100g: 3.0, servingLabel: '1 adet', servingGrams: 75 },
  { slug: 'avokado', name: 'Avokado', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 160, proteinPer100g: 2.0, carbsPer100g: 8.5, fatPer100g: 14.7, fiberPer100g: 6.7, servingLabel: '1 adet', servingGrams: 150 },
  { slug: 'nar', name: 'Nar', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 83, proteinPer100g: 1.7, carbsPer100g: 18.7, fatPer100g: 1.2, fiberPer100g: 4.0, servingLabel: '1 adet', servingGrams: 250 },
  { slug: 'incir', name: 'Taze İncir', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 74, proteinPer100g: 0.8, carbsPer100g: 19.2, fatPer100g: 0.3, fiberPer100g: 2.9, servingLabel: '1 adet', servingGrams: 50 },
  { slug: 'limon', name: 'Limon', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 29, proteinPer100g: 1.1, carbsPer100g: 9.3, fatPer100g: 0.3, fiberPer100g: 2.8, servingLabel: '1 adet', servingGrams: 60 },
  { slug: 'greyfurt', name: 'Greyfurt', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 42, proteinPer100g: 0.8, carbsPer100g: 10.7, fatPer100g: 0.1, fiberPer100g: 1.6, servingLabel: '1 adet', servingGrams: 230 },
  { slug: 'ananas', name: 'Ananas', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 50, proteinPer100g: 0.5, carbsPer100g: 13.1, fatPer100g: 0.1, fiberPer100g: 1.4, servingLabel: '1 dilim', servingGrams: 100 },
  { slug: 'yaban-mersini', name: 'Yaban Mersini', categoryLabel: 'Taze Meyve', preparationState: 'raw', caloriesPer100g: 57, proteinPer100g: 0.7, carbsPer100g: 14.5, fatPer100g: 0.3, fiberPer100g: 2.4, servingLabel: '1 avuç', servingGrams: 50 },
  { slug: 'hurma', name: 'Hurma', categoryLabel: 'Kuru Meyve', preparationState: 'prepared', caloriesPer100g: 282, proteinPer100g: 2.5, carbsPer100g: 75.0, fatPer100g: 0.4, fiberPer100g: 8.0, servingLabel: '1 adet', servingGrams: 8 },

  // Temel Yumurtalar
  { slug: 'haslanmis-yumurta', name: 'Haşlanmış Yumurta', categoryLabel: 'Temel Besin', preparationState: 'cooked', caloriesPer100g: 155, proteinPer100g: 12.6, carbsPer100g: 1.1, fatPer100g: 10.6, fiberPer100g: 0, servingLabel: '1 adet', servingGrams: 55 },
  { slug: 'yumurta-cig', name: 'Yumurta (Çiğ)', categoryLabel: 'Temel Besin', preparationState: 'raw', caloriesPer100g: 143, proteinPer100g: 12.6, carbsPer100g: 0.7, fatPer100g: 9.5, fiberPer100g: 0, servingLabel: '1 adet', servingGrams: 55 },

  // Türk Mutfağı & Günlük Temel Yemekler
  { slug: 'mercimek-corbasi', name: 'Mercimek Çorbası', categoryLabel: 'Türk Mutfağı', preparationState: 'cooked', caloriesPer100g: 68, proteinPer100g: 3.8, carbsPer100g: 9.6, fatPer100g: 1.5, fiberPer100g: 2.1, servingLabel: '1 kase', servingGrams: 250 },
  { slug: 'menemen', name: 'Menemen', categoryLabel: 'Türk Mutfağı', preparationState: 'cooked', caloriesPer100g: 112, proteinPer100g: 6.2, carbsPer100g: 4.5, fatPer100g: 7.6, fiberPer100g: 1.0, servingLabel: '1 porsiyon', servingGrams: 220 },
  { slug: 'haslanmis-tavuk-gogsu', name: 'Haşlanmış Tavuk Göğsü', categoryLabel: 'Et & Tavuk', preparationState: 'cooked', caloriesPer100g: 165, proteinPer100g: 31.0, carbsPer100g: 0, fatPer100g: 3.6, fiberPer100g: 0, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'izgara-tavuk-gogsu', name: 'Izgara Tavuk Göğsü', categoryLabel: 'Et & Tavuk', preparationState: 'cooked', caloriesPer100g: 175, proteinPer100g: 30.5, carbsPer100g: 0, fatPer100g: 4.8, fiberPer100g: 0, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'pirinc-pilavi', name: 'Pirinç Pilavı (Tereyağlı)', categoryLabel: 'Türk Mutfağı', preparationState: 'cooked', caloriesPer100g: 152, proteinPer100g: 2.7, carbsPer100g: 26.8, fatPer100g: 3.5, fiberPer100g: 0.4, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'bulgur-pilavi', name: 'Bulgur Pilavı', categoryLabel: 'Türk Mutfağı', preparationState: 'cooked', caloriesPer100g: 118, proteinPer100g: 3.6, carbsPer100g: 20.5, fatPer100g: 2.3, fiberPer100g: 3.8, servingLabel: '1 porsiyon', servingGrams: 150 },
  { slug: 'makarna-haslanmis', name: 'Makarna (Haşlanmış)', categoryLabel: 'Temel Besin', preparationState: 'cooked', caloriesPer100g: 131, proteinPer100g: 5.0, carbsPer100g: 25.0, fatPer100g: 1.1, fiberPer100g: 1.8, servingLabel: '1 porsiyon', servingGrams: 180 },
  { slug: 'kuru-fasulye', name: 'Kuru Fasulye (Etli/Sulu)', categoryLabel: 'Türk Mutfağı', preparationState: 'cooked', caloriesPer100g: 122, proteinPer100g: 6.8, carbsPer100g: 16.5, fatPer100g: 3.1, fiberPer100g: 5.4, servingLabel: '1 porsiyon', servingGrams: 220 },
  { slug: 'nohut-yemegi', name: 'Nohut Yemeği', categoryLabel: 'Türk Mutfağı', preparationState: 'cooked', caloriesPer100g: 135, proteinPer100g: 6.5, carbsPer100g: 18.2, fatPer100g: 3.8, fiberPer100g: 5.2, servingLabel: '1 porsiyon', servingGrams: 220 },
  { slug: 'yulaf-ezmesi', name: 'Yulaf Ezmesi', categoryLabel: 'Temel Besin', preparationState: 'raw', caloriesPer100g: 379, proteinPer100g: 13.2, carbsPer100g: 67.7, fatPer100g: 6.5, fiberPer100g: 10.1, servingLabel: '1 yemek kaşığı', servingGrams: 10 },
  { slug: 'yogurt', name: 'Yoğurt (Tam Yağlı)', categoryLabel: 'Süt Ürünleri', preparationState: 'prepared', caloriesPer100g: 61, proteinPer100g: 3.5, carbsPer100g: 4.7, fatPer100g: 3.3, fiberPer100g: 0, servingLabel: '1 kase', servingGrams: 200 },
  { slug: 'suzme-yogurt', name: 'Süzme Yoğurt', categoryLabel: 'Süt Ürünleri', preparationState: 'prepared', caloriesPer100g: 128, proteinPer100g: 6.5, carbsPer100g: 4.0, fatPer100g: 9.5, fiberPer100g: 0, servingLabel: '1 yemek kaşığı', servingGrams: 30 },
  { slug: 'ayran', name: 'Ayran', categoryLabel: 'İçecek', preparationState: 'prepared', caloriesPer100g: 38, proteinPer100g: 1.9, carbsPer100g: 2.9, fatPer100g: 2.0, fiberPer100g: 0, servingLabel: '1 su bardağı', servingGrams: 200 },
  { slug: 'sut', name: 'Süt (Yarım Yağlı)', categoryLabel: 'Süt Ürünleri', preparationState: 'prepared', caloriesPer100g: 46, proteinPer100g: 3.3, carbsPer100g: 4.8, fatPer100g: 1.5, fiberPer100g: 0, servingLabel: '1 su bardağı', servingGrams: 200 },
  { slug: 'beyaz-peynir', name: 'Beyaz Peynir', categoryLabel: 'Kahvaltılık', preparationState: 'prepared', caloriesPer100g: 264, proteinPer100g: 17.4, carbsPer100g: 2.5, fatPer100g: 20.5, fiberPer100g: 0, servingLabel: '1 dilim', servingGrams: 30 },
  { slug: 'kasar-peynir', name: 'Kaşar Peyniri', categoryLabel: 'Kahvaltılık', preparationState: 'prepared', caloriesPer100g: 355, proteinPer100g: 25.0, carbsPer100g: 1.5, fatPer100g: 27.5, fiberPer100g: 0, servingLabel: '1 dilim', servingGrams: 25 },
  { slug: 'siyah-zeytin', name: 'Siyah Zeytin', categoryLabel: 'Kahvaltılık', preparationState: 'prepared', caloriesPer100g: 145, proteinPer100g: 1.0, carbsPer100g: 3.8, fatPer100g: 14.2, fiberPer100g: 3.2, servingLabel: '1 adet', servingGrams: 4 },
  { slug: 'yesil-zeytin', name: 'Yeşil Zeytin', categoryLabel: 'Kahvaltılık', preparationState: 'prepared', caloriesPer100g: 115, proteinPer100g: 0.8, carbsPer100g: 6.3, fatPer100g: 10.7, fiberPer100g: 3.2, servingLabel: '1 adet', servingGrams: 4 },
  { slug: 'tam-bugday-ekmegi', name: 'Tam Buğday Ekmeği', categoryLabel: 'Fırın', preparationState: 'prepared', caloriesPer100g: 247, proteinPer100g: 10.7, carbsPer100g: 43.1, fatPer100g: 3.4, fiberPer100g: 6.8, servingLabel: '1 dilim', servingGrams: 28 },
  { slug: 'beyaz-ekmek', name: 'Beyaz Ekmek', categoryLabel: 'Fırın', preparationState: 'prepared', caloriesPer100g: 265, proteinPer100g: 9.0, carbsPer100g: 49.0, fatPer100g: 3.2, fiberPer100g: 2.7, servingLabel: '1 dilim', servingGrams: 25 },
  { slug: 'simit', name: 'Simit', categoryLabel: 'Fırın', preparationState: 'prepared', caloriesPer100g: 278, proteinPer100g: 9.2, carbsPer100g: 52.0, fatPer100g: 3.5, fiberPer100g: 2.5, servingLabel: '1 adet', servingGrams: 100 },
  { slug: 'badem', name: 'Çiğ Badem', categoryLabel: 'Kuruyemiş', preparationState: 'raw', caloriesPer100g: 579, proteinPer100g: 21.2, carbsPer100g: 21.6, fatPer100g: 49.9, fiberPer100g: 12.5, servingLabel: '10 adet', servingGrams: 12 },
  { slug: 'ceviz-ici', name: 'Ceviz İçi', categoryLabel: 'Kuruyemiş', preparationState: 'raw', caloriesPer100g: 654, proteinPer100g: 15.2, carbsPer100g: 13.7, fatPer100g: 65.2, fiberPer100g: 6.7, servingLabel: '1 adet', servingGrams: 5 },
  { slug: 'findik', name: 'Çiğ Fındık', categoryLabel: 'Kuruyemiş', preparationState: 'raw', caloriesPer100g: 628, proteinPer100g: 15.0, carbsPer100g: 16.7, fatPer100g: 60.8, fiberPer100g: 9.7, servingLabel: '10 adet', servingGrams: 12 },
];

let catalogReadyPromise: Promise<void> | null = null;

async function syncWholeFoodsCatalog(): Promise<void> {
  for (const item of WHOLE_FOODS_CATALOG) {
    const externalId = `${WHOLE_FOODS_PREFIX}${item.slug}`;
    const normalizedName = normalizeTurkish(item.name);
    const normalizedBrand = normalizeTurkish(item.categoryLabel);

    const food = await prisma.food.upsert({
      where: {
        source_externalId: {
          source: 'open_food_facts',
          externalId,
        },
      },
      update: {
        name: item.name,
        normalizedName,
        brand: item.categoryLabel,
        normalizedBrand,
        preparationState: item.preparationState,
        caloriesPer100g: item.caloriesPer100g,
        proteinPer100g: item.proteinPer100g,
        carbsPer100g: item.carbsPer100g,
        fatPer100g: item.fatPer100g,
        fiberPer100g: item.fiberPer100g,
      },
      create: {
        name: item.name,
        normalizedName,
        brand: item.categoryLabel,
        normalizedBrand,
        source: 'open_food_facts',
        externalId,
        preparationState: item.preparationState,
        caloriesPer100g: item.caloriesPer100g,
        proteinPer100g: item.proteinPer100g,
        carbsPer100g: item.carbsPer100g,
        fatPer100g: item.fatPer100g,
        fiberPer100g: item.fiberPer100g,
        lastSyncedAt: new Date(),
      },
      include: { servings: true },
    });

    if (food.servings.length === 0) {
      await prisma.foodServing.create({
        data: {
          foodId: food.id,
          label: item.servingLabel,
          grams: item.servingGrams,
        },
      });
    }
  }
}

/**
 * Ensures the built-in fruits, vegetables & basic whole foods catalog exists in PostgreSQL.
 * Runs at most once per process; resets on error so a transient DB issue can retry.
 */
export function ensureWholeFoodsCatalog(): Promise<void> {
  if (!catalogReadyPromise) {
    catalogReadyPromise = syncWholeFoodsCatalog().catch((err) => {
      catalogReadyPromise = null;
      console.warn('Whole foods catalog sync failed:', (err as Error).message);
    });
  }
  return catalogReadyPromise;
}

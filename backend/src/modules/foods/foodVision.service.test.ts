import { describe, expect, it } from 'vitest';
import { AppError } from '../../middleware/errorHandler';
import { parseGeminiVisionJson } from './foodVision.service';

describe('foodVision.service', () => {
  it('parses valid Gemini JSON and computes totals', () => {
    const raw = JSON.stringify({
      isFood: true,
      summary: 'Izgara tavuk baget ve pilav',
      items: [
        {
          name: 'Izgara tavuk baget',
          estimatedGrams: 150,
          calories: 280,
          protein: 32,
          carbs: 0,
          fat: 16,
          portionNote: '2 adet',
          confidence: 'high',
        },
        {
          name: 'Pirinç pilavı',
          estimatedGrams: 180,
          calories: 240,
          protein: 4.5,
          carbs: 48,
          fat: 3.5,
          portionNote: '1 porsiyon',
          confidence: 'medium',
        },
      ],
    });

    const result = parseGeminiVisionJson(raw);
    expect(result.items).toHaveLength(2);
    expect(result.total).toEqual({
      calories: 520,
      protein: 36.5,
      carbs: 48,
      fat: 19.5,
    });
  });

  it('strips markdown code fences if present', () => {
    const raw = '```json\n{"isFood":true,"summary":"Elma","items":[{"name":"Elma","estimatedGrams":150,"calories":78,"protein":0.4,"carbs":21,"fat":0.3}]}\n```';
    const result = parseGeminiVisionJson(raw);
    expect(result.items[0].name).toBe('Elma');
    expect(result.total.calories).toBe(78);
  });

  it('throws 422 when image is not food', () => {
    const raw = JSON.stringify({ isFood: false, summary: '', items: [] });
    expect(() => parseGeminiVisionJson(raw)).toThrowError(AppError);
  });
});

import { describe, expect, it } from 'vitest';
import { inferDefaultServing, parseGramsFromServingText } from './portionInference';

describe('portionInference', () => {
  it('parses grams from Open Food Facts serving_size text', () => {
    expect(parseGramsFromServingText('1 egg (53 g)')).toBe(53);
    expect(parseGramsFromServingText('30g')).toBe(30);
    expect(parseGramsFromServingText('1 porsiyon')).toBeNull();
  });

  it('infers per-unit weight from pack count and total weight', () => {
    expect(
      inferDefaultServing({
        name: "Yumurta L Boy 15'li",
        productQuantity: 945,
        productQuantityUnit: 'g',
      }),
    ).toEqual({ label: '1 adet', grams: 63 });

    expect(
      inferDefaultServing({
        name: 'Organik Yumurta',
        quantity: '10 x 55 g',
      }),
    ).toEqual({ label: '1 adet', grams: 55 });
  });

  it('infers egg size defaults when pack weight is absent', () => {
    expect(inferDefaultServing({ name: 'Büyük Boy Yumurta (L)' })).toEqual({
      label: '1 adet',
      grams: 63,
    });
    expect(inferDefaultServing({ name: 'Organik Yumurta' })).toEqual({
      label: '1 adet',
      grams: 55,
    });
    expect(inferDefaultServing({ name: 'Küçük Boy Yumurta S' })).toEqual({
      label: '1 adet',
      grams: 48,
    });
  });

  it('does not misclassify chocolate eggs or pasta as raw eggs', () => {
    expect(inferDefaultServing({ name: 'Kinder Sürpriz Yumurta Çikolata' })).toBeNull();
    expect(inferDefaultServing({ name: 'Yumurtalı Erişte' })).toBeNull();
  });

  it('infers other common countable foods', () => {
    expect(inferDefaultServing({ name: 'Yerli Muz' })).toEqual({ label: '1 adet', grams: 120 });
    expect(inferDefaultServing({ name: 'Tam Buğday Tost Ekmeği' })).toEqual({
      label: '1 dilim',
      grams: 28,
    });
  });
});

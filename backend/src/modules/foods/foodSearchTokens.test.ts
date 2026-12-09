import { describe, expect, it } from 'vitest';
import {
  buildSearchTokenGroups,
  buildTokenizedFoodSearchWhere,
  scoreFoodSearchMatch,
} from './foodSearchTokens';

describe('foodSearchTokens', () => {
  it('expands multi-word Turkish queries with English equivalents', () => {
    const groups = buildSearchTokenGroups('tavuk baget');
    expect(groups).toEqual([
      { token: 'tavuk', variants: ['tavuk', 'chicken'] },
      { token: 'baget', variants: ['baget', 'drumstick'] },
    ]);
  });

  it('normalizes Turkish characters before mapping', () => {
    const groups = buildSearchTokenGroups('Hamsi Izgara');
    expect(groups).toEqual([
      { token: 'hamsi', variants: ['hamsi', 'anchovy'] },
      { token: 'izgara', variants: ['izgara', 'grilled'] },
    ]);
  });

  it('builds AND-over-tokens Prisma filter with OR-over-variants', () => {
    const where = buildTokenizedFoodSearchWhere('tavuk baget');
    expect(where.AND).toHaveLength(2);
  });

  it('ranks concise exact/word-boundary matches above long partial matches', () => {
    const groups = buildSearchTokenGroups('tavuk baget');
    const drumstickScore = scoreFoodSearchMatch(
      'chicken, broiler, rotisserie, bbq, drumstick, meat and skin',
      'tavuk baget',
      groups,
      { isWholeFood: false, isUserCustom: false, isUsda: true },
    );
    const soupScore = scoreFoodSearchMatch(
      'restaurant, italian, chicken parmesan with long extra description and drumstick',
      'tavuk baget',
      groups,
      { isWholeFood: false, isUserCustom: false, isUsda: true },
    );

    expect(drumstickScore).toBeGreaterThan(soupScore);
  });
});

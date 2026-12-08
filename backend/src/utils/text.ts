const TURKISH_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  İ: 'i',
  I: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

/**
 * Normalizes Turkish characters and collapses whitespace for consistent search indexing.
 */
export function normalizeTurkish(text: string): string {
  return text
    .replace(/[çÇğĞıİIöÖşŞüÜ]/g, (char) => TURKISH_MAP[char] ?? char)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

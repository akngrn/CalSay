import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';
import { round2 } from '../../utils/text';
import { AnalyzeFoodImageInput } from './foods.schema';

const visionItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  estimatedGrams: z.coerce.number().positive().max(5000),
  calories: z.coerce.number().min(0).max(10000),
  protein: z.coerce.number().min(0).max(1000),
  carbs: z.coerce.number().min(0).max(1000),
  fat: z.coerce.number().min(0).max(1000),
  portionNote: z.string().trim().max(100).optional().default(''),
  confidence: z.enum(['high', 'medium', 'low']).optional().default('medium'),
});

const visionResponseSchema = z.object({
  isFood: z.boolean(),
  summary: z.string().trim().max(240).optional().default(''),
  items: z.array(visionItemSchema).max(12).default([]),
});

export type VisionFoodItem = z.infer<typeof visionItemSchema>;

export interface FoodImageAnalysisResult {
  summary: string;
  items: VisionFoodItem[];
  total: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  disclaimer: string;
}

const SYSTEM_PROMPT = [
  'Sen bir beslenme ve kalori tahmin uzmanısın. Verilen yemek fotoğrafını incele ve tabaktaki yiyecekleri Türkçe olarak tanımla.',
  'Sadece geçerli bir JSON nesnesi döndür. Markdown kod bloğu veya ekstra açıklama yazma.',
  'JSON şeması:',
  '{',
  '  "isFood": boolean,',
  '  "summary": "Tabaktaki öğünün kısa Türkçe özeti",',
  '  "items": [',
  '    {',
  '      "name": "Yiyecek adı (Türkçe, kısa ve net)",',
  '      "estimatedGrams": number,',
  '      "calories": number,',
  '      "protein": number,',
  '      "carbs": number,',
  '      "fat": number,',
  '      "portionNote": "Örn: 1 orta porsiyon / 2 adet",',
  '      "confidence": "high" | "medium" | "low"',
  '    }',
  '  ]',
  '}',
  'Kurallar:',
  '- Fotoğrafta yiyecek veya içecek yoksa "isFood": false ve "items": [] döndür.',
  '- Kalori ve makro değerleri tahmini porsiyon (estimatedGrams) toplamı için hesapla (100g için değil).',
  '- Porsiyon büyüklüğünü görseldeki tabak/çatal oranına göre gerçekçi tahmin et.',
].join('\n');

export function parseGeminiVisionJson(rawText: string): FoodImageAnalysisResult {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(cleaned);
  } catch {
    throw new AppError(
      'Görsel analiz yanıtı okunamadı. Lütfen daha net bir fotoğrafla tekrar deneyin.',
      502,
      'AI_INVALID_RESPONSE',
    );
  }

  const validated = visionResponseSchema.safeParse(parsedRaw);
  if (!validated.success) {
    throw new AppError(
      'Görsel analiz çıktısı beklenen formatta değil.',
      502,
      'AI_INVALID_RESPONSE',
    );
  }

  const data = validated.data;
  if (!data.isFood || data.items.length === 0) {
    throw new AppError(
      'Fotoğrafta tanınabilir bir yiyecek veya içecek bulunamadı.',
      422,
      'NOT_A_FOOD_IMAGE',
    );
  }

  const items = data.items.map((item) => ({
    ...item,
    estimatedGrams: round2(item.estimatedGrams),
    calories: round2(item.calories),
    protein: round2(item.protein),
    carbs: round2(item.carbs),
    fat: round2(item.fat),
  }));

  const total = items.reduce(
    (acc, item) => ({
      calories: round2(acc.calories + item.calories),
      protein: round2(acc.protein + item.protein),
      carbs: round2(acc.carbs + item.carbs),
      fat: round2(acc.fat + item.fat),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  return {
    summary: data.summary || items.map((i) => i.name).join(', '),
    items,
    total,
    disclaimer:
      'Değerler yapay zeka tarafından görsele göre yaklaşık tahmin edilmiştir. Porsiyon gramajını düzenleyebilirsiniz.',
  };
}

export async function analyzeFoodImage(
  input: AnalyzeFoodImageInput,
): Promise<FoodImageAnalysisResult> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(
      'Görsel analiz için GEMINI_API_KEY tanımlı değil. Google AI Studio üzerinden ücretsiz anahtar alıp backend/.env dosyasına ekleyebilirsiniz.',
      503,
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const cleanBase64 = input.imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  const userText = input.hint
    ? `Bu yemek fotoğrafını analiz et. Kullanıcı notu: ${input.hint}`
    : 'Bu yemek fotoğrafını analiz et ve yaklaşık kalori/makro değerlerini çıkar.';

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`;

  let response: globalThis.Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              { text: userText },
              {
                inline_data: {
                  mime_type: input.mimeType,
                  data: cleanBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(25000),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bilinmeyen bağlantı hatası';
    throw new AppError(
      `Görsel analiz servisine ulaşılamadı: ${message}`,
      503,
      'AI_PROVIDER_UNAVAILABLE',
    );
  }

  if (response.status === 429) {
    throw new AppError(
      'Ücretsiz Gemini API kullanım limiti (RPM/RPD) geçici olarak doldu. Lütfen biraz bekleyip tekrar deneyin.',
      429,
      'AI_RATE_LIMIT',
    );
  }

  if (!response.ok) {
    throw new AppError(
      `Görsel analiz servisi hata döndürdü (HTTP ${response.status}).`,
      502,
      'AI_PROVIDER_ERROR',
    );
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new AppError(
      'Görsel analiz servisinden boş yanıt alındı.',
      502,
      'AI_EMPTY_RESPONSE',
    );
  }

  return parseGeminiVisionJson(text);
}

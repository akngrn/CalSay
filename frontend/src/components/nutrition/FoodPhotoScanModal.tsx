import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Check, ImagePlus, Loader2, Plus, Search, Sparkles, X } from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { apiRequest } from '../../services/api';
import { FoodItem, MEAL_LABELS, MealType } from '../../types/nutrition';
import { Button } from '../ui/Button';

interface VisionFoodItem {
  name: string;
  estimatedGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  portionNote?: string;
  confidence: 'high' | 'medium' | 'low';
}

interface FoodImageAnalysis {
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

interface EditableVisionItem extends VisionFoodItem {
  baseGrams: number;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  logged?: boolean;
}

interface FoodPhotoScanModalProps {
  defaultMeal: MealType;
  defaultDate: string;
  onClose: () => void;
  onSearchFood: (foodName: string) => void;
}

async function compressImageToBase64(
  file: File,
  maxDimension = 1024,
  quality = 0.82,
): Promise<{ imageBase64: string; mimeType: 'image/jpeg'; previewUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Görsel yüklenemedi.'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tarayıcı görsel işleme bağlamı oluşturulamadı.');
  }

  ctx.drawImage(img, 0, 0, width, height);
  const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = compressedDataUrl.split(',')[1] || '';

  return {
    imageBase64: base64,
    mimeType: 'image/jpeg',
    previewUrl: compressedDataUrl,
  };
}

const CONFIDENCE_LABELS: Record<'high' | 'medium' | 'low', string> = {
  high: 'Yüksek güven',
  medium: 'Orta güven',
  low: 'Düşük güven',
};

export function FoodPhotoScanModal({
  defaultMeal,
  defaultDate,
  onClose,
  onSearchFood,
}: FoodPhotoScanModalProps) {
  const queryClient = useQueryClient();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{
    imageBase64: string;
    mimeType: 'image/jpeg';
  } | null>(null);
  const [hint, setHint] = useState('');
  const [mealType, setMealType] = useState<MealType>(defaultMeal);
  const [summary, setSummary] = useState<string | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  const [items, setItems] = useState<EditableVisionItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loggingIndex, setLoggingIndex] = useState<number | null>(null);

  const analyzeMutation = useMutation({
    mutationFn: (payload: { imageBase64: string; mimeType: 'image/jpeg'; hint?: string }) =>
      apiRequest<{ analysis: FoodImageAnalysis }>('/foods/analyze-image', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: ({ analysis }) => {
      setError(null);
      setSummary(analysis.summary);
      setDisclaimer(analysis.disclaimer);
      setItems(
        analysis.items.map((item) => ({
          ...item,
          baseGrams: item.estimatedGrams,
          baseCalories: item.calories,
          baseProtein: item.protein,
          baseCarbs: item.carbs,
          baseFat: item.fat,
          logged: false,
        })),
      );
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Görsel analiz edilemedi.');
    },
  });

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setSummary(null);
    setItems([]);

    try {
      const compressed = await compressImageToBase64(file);
      setPreviewUrl(compressed.previewUrl);
      setImagePayload({
        imageBase64: compressed.imageBase64,
        mimeType: compressed.mimeType,
      });
      analyzeMutation.mutate({
        imageBase64: compressed.imageBase64,
        mimeType: compressed.mimeType,
        hint: hint.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görsel hazırlanamadı.');
    }
  };

  const handleUpdateGrams = (index: number, nextGramsRaw: string) => {
    const nextGrams = Math.max(0, Number(nextGramsRaw) || 0);
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const ratio = item.baseGrams > 0 ? nextGrams / item.baseGrams : 0;
        return {
          ...item,
          estimatedGrams: nextGrams,
          calories: Math.round(item.baseCalories * ratio),
          protein: Math.round(item.baseProtein * ratio * 10) / 10,
          carbs: Math.round(item.baseCarbs * ratio * 10) / 10,
          fat: Math.round(item.baseFat * ratio * 10) / 10,
          logged: false,
        };
      }),
    );
  };

  const handleLogItem = async (index: number) => {
    const item = items[index];
    if (!item || item.estimatedGrams <= 0) return;

    setLoggingIndex(index);
    setError(null);
    try {
      const factor = 100 / item.estimatedGrams;
      const { food } = await apiRequest<{ food: FoodItem }>('/foods/custom', {
        method: 'POST',
        body: JSON.stringify({
          name: item.name,
          brand: 'AI Görsel Tahmini',
          preparationState: 'prepared',
          caloriesPer100g: Math.min(2000, Math.round(item.calories * factor * 10) / 10),
          proteinPer100g: Math.min(100, Math.round(item.protein * factor * 10) / 10),
          carbsPer100g: Math.min(100, Math.round(item.carbs * factor * 10) / 10),
          fatPer100g: Math.min(100, Math.round(item.fat * factor * 10) / 10),
          servingLabel: item.portionNote || `${item.estimatedGrams} g`,
          servingGrams: item.estimatedGrams,
        }),
      });

      await apiRequest('/meals/entries', {
        method: 'POST',
        body: JSON.stringify({
          date: defaultDate,
          mealType,
          foodId: food.id,
          grams: item.estimatedGrams,
          servingLabel: item.portionNote || `${item.estimatedGrams} g (AI)`,
        }),
      });

      setItems((prev) =>
        prev.map((entry, idx) => (idx === index ? { ...entry, logged: true } : entry)),
      );
      queryClient.invalidateQueries({ queryKey: ['diary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Öğüne eklenirken hata oluştu.');
    } finally {
      setLoggingIndex(null);
    }
  };

  const total = items.reduce(
    (acc, item) => ({
      calories: Math.round(acc.calories + item.calories),
      protein: Math.round((acc.protein + item.protein) * 10) / 10,
      carbs: Math.round((acc.carbs + item.carbs) * 10) / 10,
      fat: Math.round((acc.fat + item.fat) * 10) / 10,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--color-text-primary)]">
              <Sparkles className="h-5 w-5 text-[var(--color-primary)]" />
              Fotoğraftan Kalori Tahmini
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Yemeğin fotoğrafını çekin veya yükleyin; Gemini AI yaklaşık besin ve kalori değerlerini çıkarsın.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--color-text-secondary)]">
              İsteğe bağlı ipucu (daha isabetli porsiyon için)
            </label>
            <input
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Örn: 200g tavuk baget, az yağlı pilav"
              className="h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 text-sm text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => cameraInputRef.current?.click()}
              disabled={analyzeMutation.isPending}
            >
              <Camera className="h-4 w-4" />
              Fotoğraf Çek
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => galleryInputRef.current?.click()}
              disabled={analyzeMutation.isPending}
            >
              <ImagePlus className="h-4 w-4" />
              Galeriden / Dosyadan Seç
            </Button>
            {imagePayload && !analyzeMutation.isPending ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  analyzeMutation.mutate({
                    ...imagePayload,
                    hint: hint.trim() || undefined,
                  })
                }
              >
                Tekrar Analiz Et
              </Button>
            ) : null}
          </div>
        </div>

        {previewUrl ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
            <img
              src={previewUrl}
              alt="Yüklenen yemek"
              className="max-h-56 w-full object-contain"
            />
          </div>
        ) : null}

        {analyzeMutation.isPending ? (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-6 text-sm text-[var(--color-text-secondary)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--color-primary)]" />
            Görsel analiz ediliyor, besinler tahmin ediliyor...
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {items.length > 0 ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">{summary}</p>
                <div className="mt-1 flex flex-wrap gap-3 text-xs tabular-nums">
                  <span className="font-bold text-[var(--color-text-primary)]">
                    Toplam: {total.calories} kcal
                  </span>
                  <span className="text-[var(--color-protein)]">P: {total.protein}g</span>
                  <span className="text-[var(--color-carbs)]">K: {total.carbs}g</span>
                  <span className="text-[var(--color-fat)]">Y: {total.fat}g</span>
                </div>
              </div>
              <select
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealType)}
                className="h-9 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-text-primary)]"
              >
                {(Object.keys(MEAL_LABELS) as MealType[]).map((key) => (
                  <option key={key} value={key}>
                    {MEAL_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          {item.name}
                        </span>
                        <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)]">
                          {CONFIDENCE_LABELS[item.confidence]}
                        </span>
                      </div>
                      {item.portionNote ? (
                        <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                          Tahmini porsiyon: {item.portionNote}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={item.estimatedGrams}
                        onChange={(e) => handleUpdateGrams(idx, e.target.value)}
                        className="h-8 w-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 text-right text-xs font-semibold tabular-nums text-[var(--color-text-primary)]"
                      />
                      <span className="text-xs text-[var(--color-text-secondary)]">g</span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-3 text-xs tabular-nums">
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        {Math.round(item.calories)} kcal
                      </span>
                      <span className="text-[var(--color-protein)]">P: {item.protein}g</span>
                      <span className="text-[var(--color-carbs)]">K: {item.carbs}g</span>
                      <span className="text-[var(--color-fat)]">Y: {item.fat}g</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          onSearchFood(item.name);
                          onClose();
                        }}
                      >
                        <Search className="h-3.5 w-3.5" />
                        Veritabanında Ara
                      </Button>
                      <Button
                        size="sm"
                        disabled={loggingIndex === idx || item.logged || item.estimatedGrams <= 0}
                        onClick={() => handleLogItem(idx)}
                      >
                        {item.logged ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Eklendi
                          </>
                        ) : loggingIndex === idx ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Ekleniyor
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            Öğüne Ekle
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {disclaimer ? (
              <p className="text-[11px] text-[var(--color-text-secondary)]">{disclaimer}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

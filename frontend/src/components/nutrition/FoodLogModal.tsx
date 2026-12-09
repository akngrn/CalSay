import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../../services/api';
import {
  FoodItem,
  FoodServing,
  MEAL_LABELS,
  MealType,
  PREP_LABELS,
  formatNutrient,
  getTodayIsoDate,
} from '../../types/nutrition';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface FoodLogModalProps {
  food: FoodItem;
  defaultMealType?: MealType;
  defaultDate?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

function calcPreview(per100g: number | null, grams: number): number | null {
  if (per100g === null || !Number.isFinite(grams) || grams <= 0) return null;
  return Math.round(grams * (per100g / 100) * 10) / 10;
}

function formatServingLabel(baseLabel: string, qty: number): string {
  const clean = baseLabel.trim();
  if (qty === 1) return clean;
  if (/^1\s+/.test(clean)) {
    return `${qty} ${clean.replace(/^1\s+/, '')}`;
  }
  return `${qty} × ${clean}`;
}

export function FoodLogModal({
  food,
  defaultMealType = 'lunch',
  defaultDate = getTodayIsoDate(),
  onClose,
  onSuccess,
}: FoodLogModalProps) {
  const queryClient = useQueryClient();
  const [servings, setServings] = useState<FoodServing[]>(food.servings);
  const [inputMode, setInputMode] = useState<'grams' | 'serving'>(
    food.servings.length > 0 ? 'serving' : 'grams',
  );
  const [selectedServingId, setSelectedServingId] = useState<string>(
    food.servings[0]?.id ?? '',
  );
  const [quantity, setQuantity] = useState<string>('1');
  const [grams, setGrams] = useState<string>('100');
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [date, setDate] = useState<string>(defaultDate);
  const [error, setError] = useState<string | null>(null);

  // Custom "1 adet = X g" inline editor
  const [showServingEditor, setShowServingEditor] = useState(false);
  const [customLabel, setCustomLabel] = useState(food.servings[0]?.label || '1 adet');
  const [customGrams, setCustomGrams] = useState(
    food.servings[0] ? String(food.servings[0].grams) : '',
  );

  const activeServing =
    servings.find((s) => s.id === selectedServingId) ?? servings[0] ?? null;

  const numericQty = Number(quantity);
  const numericGrams =
    inputMode === 'serving' && activeServing
      ? Number.isFinite(numericQty) && numericQty > 0
        ? Math.round(numericQty * activeServing.grams * 10) / 10
        : 0
      : Number(grams);

  const effectiveServingLabel =
    inputMode === 'serving' && activeServing && Number.isFinite(numericQty) && numericQty > 0
      ? formatServingLabel(activeServing.label, numericQty)
      : null;

  const saveServingMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ food: FoodItem }>(`/foods/${food.id}/servings`, {
        method: 'POST',
        body: JSON.stringify({
          label: customLabel.trim() || '1 adet',
          grams: Number(customGrams),
        }),
      }),
    onSuccess: (res) => {
      const updatedServings = res.food.servings;
      setServings(updatedServings);
      const targetLabel = (customLabel.trim() || '1 adet').toLowerCase();
      const matched =
        updatedServings.find((s) => s.label.toLowerCase() === targetLabel) ??
        updatedServings[0];
      if (matched) {
        setSelectedServingId(matched.id);
        setInputMode('serving');
        setQuantity('1');
      }
      setShowServingEditor(false);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['foods-search'] });
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
    onError: (err: Error) => {
      setError(err.message || 'Porsiyon kaydedilemedi.');
    },
  });

  const mutation = useMutation({
    mutationFn: () =>
      apiRequest('/meals/entries', {
        method: 'POST',
        body: JSON.stringify({
          date,
          mealType,
          foodId: food.id,
          grams: numericGrams,
          servingLabel: effectiveServingLabel,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      onSuccess?.();
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message || 'Besin eklenemedi.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(numericGrams) || numericGrams <= 0) {
      setError(
        inputMode === 'serving'
          ? 'Lütfen 0’dan büyük bir adet/porsiyon girin.'
          : 'Lütfen 0’dan büyük bir gramaj girin.',
      );
      return;
    }
    mutation.mutate();
  };

  const adjustQuantity = (delta: number) => {
    const current = Number(quantity);
    const base = Number.isFinite(current) && current > 0 ? current : 1;
    const next = Math.max(0.5, Math.round((base + delta) * 10) / 10);
    setQuantity(String(next));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl bg-[var(--color-surface)] p-6 shadow-xl sm:rounded-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-[var(--color-text-primary)]">{food.name}</h3>
              <span className="rounded-lg bg-[var(--color-surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-secondary)]">
                {PREP_LABELS[food.preparationState]}
              </span>
            </div>
            {food.brand ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{food.brand}</p>
            ) : null}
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

        {/* Live Nutrition Preview */}
        <div className="mb-5 grid grid-cols-4 gap-2 rounded-2xl bg-[var(--color-bg)] p-3.5 text-center">
          <div>
            <p className="text-xs text-[var(--color-text-secondary)]">Kalori</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--color-text-primary)]">
              {formatNutrient(calcPreview(food.caloriesPer100g, numericGrams))}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-protein)]">Protein</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--color-text-primary)]">
              {formatNutrient(calcPreview(food.proteinPer100g, numericGrams), 'g')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-carbs)]">Karb</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--color-text-primary)]">
              {formatNutrient(calcPreview(food.carbsPer100g, numericGrams), 'g')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-fat)]">Yağ</p>
            <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--color-text-primary)]">
              {formatNutrient(calcPreview(food.fatPer100g, numericGrams), 'g')}
            </p>
          </div>
        </div>

        {error ? (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Unit Mode & Custom Serving */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {servings.length > 0 ? (
                <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
                  <button
                    type="button"
                    onClick={() => setInputMode('serving')}
                    className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      inputMode === 'serving'
                        ? 'bg-[var(--color-surface)] text-[var(--color-primary-text)] shadow-xs'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    Adet / Porsiyon
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('grams')}
                    className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      inputMode === 'grams'
                        ? 'bg-[var(--color-surface)] text-[var(--color-primary-text)] shadow-xs'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    Gramaj (g)
                  </button>
                </div>
              ) : (
                <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                  Miktar Seçimi
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!showServingEditor && activeServing) {
                    setCustomLabel(activeServing.label);
                    setCustomGrams(String(activeServing.grams));
                  }
                  setShowServingEditor((prev) => !prev);
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {servings.length > 0 ? '1 adet gramajını düzenle' : '+ 1 adet = ? g tanımla'}
              </button>
            </div>

            {showServingEditor ? (
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
                <p className="mb-2 text-xs font-medium text-[var(--color-text-primary)]">
                  Bu ürün için porsiyon / adet ağırlığı kaydet
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px_auto]">
                  <input
                    type="text"
                    placeholder="Örn. 1 adet"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    className="h-9 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    min="1"
                    max="5000"
                    step="0.5"
                    placeholder="Gram (g)"
                    value={customGrams}
                    onChange={(e) => setCustomGrams(e.target.value)}
                    className="h-9 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    isLoading={saveServingMutation.isPending}
                    onClick={() => {
                      const g = Number(customGrams);
                      if (!Number.isFinite(g) || g <= 0) {
                        setError('Lütfen 0’dan büyük bir adet gramajı girin.');
                        return;
                      }
                      setError(null);
                      saveServingMutation.mutate();
                    }}
                  >
                    Kaydet
                  </Button>
                </div>
              </div>
            ) : null}

            {inputMode === 'serving' && servings.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {servings.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedServingId(s.id)}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeServing?.id === s.id
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                        : 'border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]'
                    }`}
                  >
                    {s.label} ({s.grams} g)
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {inputMode === 'serving' && activeServing ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-[var(--color-text-primary)]">
                    Adet ({activeServing.label})
                  </label>
                  <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                    = {numericGrams > 0 ? `${numericGrams} g` : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustQuantity(-1)}
                    className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
                    aria-label="Azalt"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min="0.5"
                    max="100"
                    step="0.5"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                    className="h-11 w-full min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-center text-sm font-semibold tabular-nums text-[var(--color-text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => adjustQuantity(1)}
                    className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
                    aria-label="Artır"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <Input
                label="Gramaj (g)"
                type="number"
                min="1"
                max="10000"
                step="0.5"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                required
              />
            )}
            <Input
              label="Tarih"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]">
              Öğün
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(MEAL_LABELS) as MealType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMealType(type)}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    mealType === type
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                      : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
                  }`}
                >
                  {MEAL_LABELS[type]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              İptal
            </Button>
            <Button type="submit" isLoading={mutation.isPending}>
              Günlüğe Ekle
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

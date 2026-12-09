import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api';
import { FoodItem, formatNutrient } from '../../types/nutrition';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface CustomRecipeModalProps {
  onClose: () => void;
  onCreated?: () => void;
}

interface DraftIngredient {
  food: FoodItem;
  grams: string;
}

export function CustomRecipeModal({ onClose, onCreated }: CustomRecipeModalProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [servingsCount, setServingsCount] = useState('1');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [ingredients, setIngredients] = useState<DraftIngredient[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedTerm(searchTerm.trim()), 350);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const searchQuery = useQuery({
    queryKey: ['recipe-food-search', debouncedTerm],
    queryFn: () =>
      apiRequest<{ items: FoodItem[] }>(
        `/foods/search?q=${encodeURIComponent(debouncedTerm)}&page=1&pageSize=8`,
      ),
    enabled: debouncedTerm.length >= 2,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/recipes', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          servingsCount: Math.max(1, Number(servingsCount) || 1),
          ingredients: ingredients.map((i) => ({
            foodId: i.food.id,
            grams: Number(i.grams),
          })),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
      onCreated?.();
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message || 'Tarif kaydedilemedi.');
    },
  });

  const addIngredient = (food: FoodItem) => {
    if (ingredients.some((i) => i.food.id === food.id)) return;
    const defaultGrams = food.servings[0]?.grams ? String(food.servings[0].grams) : '100';
    setIngredients((prev) => [...prev, { food, grams: defaultGrams }]);
    setSearchTerm('');
    setDebouncedTerm('');
  };

  const totalMacros = ingredients.reduce(
    (acc, item) => {
      const g = Number(item.grams);
      if (!Number.isFinite(g) || g <= 0) return acc;
      const ratio = g / 100;
      return {
        calories: acc.calories + (item.food.caloriesPer100g ?? 0) * ratio,
        protein: acc.protein + (item.food.proteinPer100g ?? 0) * ratio,
        carbs: acc.carbs + (item.food.carbsPer100g ?? 0) * ratio,
        fat: acc.fat + (item.food.fatPer100g ?? 0) * ratio,
      };
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Lütfen en az 2 karakterlik bir öğün/tarif adı girin.');
      return;
    }
    if (ingredients.length === 0) {
      setError('En az bir malzeme eklemelisiniz.');
      return;
    }
    if (ingredients.some((i) => !Number.isFinite(Number(i.grams)) || Number(i.grams) <= 0)) {
      setError('Tüm malzemelerin gramajı 0’dan büyük olmalıdır.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--color-surface)] p-6 shadow-xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold">Yeni Öğün / Tarif Oluştur</h3>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Sık tükettiğiniz besinleri birleştirip tek tıkla ekleyin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px]">
            <Input
              label="Tarif / Öğün Adı"
              placeholder="Örn. Klasik Kahvaltım"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Porsiyon"
              type="number"
              min="1"
              max="50"
              value={servingsCount}
              onChange={(e) => setServingsCount(e.target.value)}
            />
          </div>

          <Input
            label="Not (İsteğe bağlı)"
            placeholder="Örn. 2 yumurta, domates, tam buğday ekmek"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          {/* Search & add ingredients */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-[var(--color-text-primary)]">
              Malzeme Ekle
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--color-text-secondary)]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Malzeme ara (örn. yumurta, domates, yulaf)..."
                className="h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] pr-3 pl-9 text-sm focus:border-[var(--color-primary)] focus:outline-none"
              />
            </div>

            {debouncedTerm.length >= 2 && searchQuery.data?.items ? (
              <div className="max-h-44 divide-y divide-[var(--color-border)] overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                {searchQuery.data.items.length === 0 ? (
                  <p className="p-3 text-xs text-[var(--color-text-secondary)]">Sonuç bulunamadı.</p>
                ) : (
                  searchQuery.data.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addIngredient(item)}
                      className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--color-surface-muted)]"
                    >
                      <span className="truncate font-medium">
                        {item.name}
                        {item.brand ? (
                          <span className="ml-1 text-[var(--color-text-secondary)]">
                            · {item.brand}
                          </span>
                        ) : null}
                      </span>
                      <span className="ml-2 inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--color-primary)]">
                        <Plus className="h-3.5 w-3.5" /> Ekle
                      </span>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>

          {/* Selected ingredients */}
          {ingredients.length > 0 ? (
            <div className="space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
              <p className="text-xs font-semibold text-[var(--color-text-secondary)]">
                Malzemeler ({ingredients.length})
              </p>
              <div className="space-y-2">
                {ingredients.map((item, idx) => (
                  <div
                    key={item.food.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-surface)] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{item.food.name}</p>
                      {item.food.servings[0] ? (
                        <button
                          type="button"
                          onClick={() =>
                            setIngredients((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, grams: String(item.food.servings[0].grams) } : p,
                              ),
                            )
                          }
                          className="cursor-pointer text-[11px] text-[var(--color-primary)] hover:underline"
                        >
                          {item.food.servings[0].label} ({item.food.servings[0].grams} g)
                        </button>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        max="5000"
                        step="0.5"
                        value={item.grams}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, grams: e.target.value } : p)),
                          )
                        }
                        className="h-8 w-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-right text-xs font-semibold tabular-nums"
                      />
                      <span className="text-xs text-[var(--color-text-secondary)]">g</span>
                      <button
                        type="button"
                        onClick={() =>
                          setIngredients((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="cursor-pointer rounded-lg p-1 text-[var(--color-text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-2 text-xs tabular-nums">
                <span className="font-bold">{Math.round(totalMacros.calories)} kcal</span>
                <span className="text-[var(--color-protein)]">P: {formatNutrient(totalMacros.protein, 'g')}</span>
                <span className="text-[var(--color-carbs)]">K: {formatNutrient(totalMacros.carbs, 'g')}</span>
                <span className="text-[var(--color-fat)]">Y: {formatNutrient(totalMacros.fat, 'g')}</span>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              İptal
            </Button>
            <Button type="submit" isLoading={createMutation.isPending}>
              Tarifi Kaydet
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

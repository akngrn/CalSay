import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { apiRequest } from '../services/api';
import {
  DailyDiary,
  MEAL_LABELS,
  MealEntryItem,
  MealType,
  formatNutrient,
  getTodayIsoDate,
} from '../types/nutrition';

function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function DiaryPage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getTodayIsoDate());
  const [editingEntry, setEditingEntry] = useState<MealEntryItem | null>(null);
  const [editGrams, setEditGrams] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const diaryQuery = useQuery({
    queryKey: ['diary', date],
    queryFn: () => apiRequest<DailyDiary>(`/meals/diary?date=${date}`),
  });

  const deleteMutation = useMutation({
    mutationFn: (entryId: string) =>
      apiRequest(`/meals/entries/${entryId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['diary', date] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ entryId, grams }: { entryId: string; grams: number }) =>
      apiRequest(`/meals/entries/${entryId}`, {
        method: 'PATCH',
        body: JSON.stringify({ grams }),
      }),
    onSuccess: () => {
      setEditingEntry(null);
      queryClient.invalidateQueries({ queryKey: ['diary', date] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const copyYesterdayMutation = useMutation({
    mutationFn: (mealType: MealType) =>
      apiRequest<{ copiedCount: number }>('/meals/copy', {
        method: 'POST',
        body: JSON.stringify({
          sourceDate: shiftIsoDate(date, -1),
          sourceMealType: mealType,
          targetDate: date,
          targetMealType: mealType,
        }),
      }),
    onSuccess: (res, mealType) => {
      setFeedback(`${MEAL_LABELS[mealType]} öğününe dünden ${res.copiedCount} kayıt kopyalandı.`);
      queryClient.invalidateQueries({ queryKey: ['diary', date] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => {
      setFeedback(err.message || 'Dünden kopyalanacak kayıt bulunamadı.');
    },
  });

  const repeatTodayMutation = useMutation({
    mutationFn: ({ entryId, mealType }: { entryId: string; mealType: MealType }) =>
      apiRequest(`/meals/entries/${entryId}/repeat`, {
        method: 'POST',
        body: JSON.stringify({
          targetDate: getTodayIsoDate(),
          targetMealType: mealType,
        }),
      }),
    onSuccess: () => {
      setFeedback('Kayıt bugünkü günlüğünüze tekrar eklendi.');
      queryClient.invalidateQueries({ queryKey: ['diary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const totals = diaryQuery.data?.totals ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Beslenme Günlüğü
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Öğünlerinizi inceleyin, düzenleyin veya önceki günlerden kopyalayın.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDate((d) => shiftIsoDate(d, -1))}
            aria-label="Önceki gün"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-medium"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDate((d) => shiftIsoDate(d, 1))}
            aria-label="Sonraki gün"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {feedback ? (
        <div className="flex items-center justify-between rounded-2xl border border-[var(--color-primary)]/30 bg-[var(--color-primary-soft)] px-4 py-2.5 text-sm text-[var(--color-primary-text)]">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer font-semibold hover:underline"
          >
            Kapat
          </button>
        </div>
      ) : null}

      {/* Daily Summary */}
      <Card>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-[var(--color-text-secondary)]">Toplam Kalori</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{Math.round(totals.calories)} kcal</p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-protein)]">Protein</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{formatNutrient(totals.protein, ' g')}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-carbs)]">Karbonhidrat</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{formatNutrient(totals.carbs, ' g')}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-fat)]">Yağ</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{formatNutrient(totals.fat, ' g')}</p>
          </div>
        </div>
      </Card>

      {/* Meal Sections */}
      {diaryQuery.isLoading ? (
        <Card>
          <p className="text-sm text-[var(--color-text-secondary)]">Günlük yükleniyor...</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {diaryQuery.data?.meals.map((meal) => (
            <Card key={meal.mealType}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--color-text-primary)]">
                    {MEAL_LABELS[meal.mealType]}
                  </h2>
                  <p className="text-xs tabular-nums text-[var(--color-text-secondary)]">
                    {Math.round(meal.totals.calories)} kcal · P {formatNutrient(meal.totals.protein, 'g')} · K{' '}
                    {formatNutrient(meal.totals.carbs, 'g')} · Y {formatNutrient(meal.totals.fat, 'g')}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyYesterdayMutation.mutate(meal.mealType)}
                    disabled={copyYesterdayMutation.isPending}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Dünden Kopyala
                  </Button>
                  <Link
                    to={`/foods?meal=${meal.mealType}&date=${date}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ekle
                  </Link>
                </div>
              </div>

              {meal.entries.length === 0 ? (
                <p className="py-2 text-sm text-[var(--color-text-secondary)]">
                  Bu öğünde henüz kayıt yok.
                </p>
              ) : (
                <div className="divide-y divide-[var(--color-border)]">
                  {meal.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--color-text-primary)]">
                          {entry.foodName}
                        </p>
                        <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                          {entry.grams} g
                          {entry.servingLabel ? ` (${entry.servingLabel})` : ''} ·{' '}
                          {entry.brand ? `${entry.brand} · ` : ''}
                          P: {formatNutrient(entry.protein, 'g')} · K:{' '}
                          {formatNutrient(entry.carbs, 'g')} · Y: {formatNutrient(entry.fat, 'g')}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <span className="text-sm font-semibold tabular-nums">
                          {formatNutrient(entry.calories, ' kcal')}
                        </span>
                        <div className="flex items-center gap-1">
                          {date !== getTodayIsoDate() ? (
                            <button
                              type="button"
                              onClick={() =>
                                repeatTodayMutation.mutate({
                                  entryId: entry.id,
                                  mealType: meal.mealType,
                                })
                              }
                              className="cursor-pointer rounded-lg p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
                              title="Bugüne tekrar ekle"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry(entry);
                              setEditGrams(String(entry.grams));
                            }}
                            className="cursor-pointer rounded-lg p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
                            title="Gramajı düzenle"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(entry.id)}
                            className="cursor-pointer rounded-lg p-1.5 text-[var(--color-text-secondary)] hover:bg-red-500/10 hover:text-red-600"
                            title="Sil"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Edit Grams Modal */}
      {editingEntry ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="w-full max-w-sm">
            <h3 className="text-base font-bold">{editingEntry.foodName}</h3>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Yeni gramaj miktarını girin:
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(editGrams);
                if (val > 0) {
                  updateMutation.mutate({ entryId: editingEntry.id, grams: val });
                }
              }}
              className="mt-4 space-y-4"
            >
              <input
                type="number"
                min="1"
                max="10000"
                step="0.5"
                value={editGrams}
                onChange={(e) => setEditGrams(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--color-border)] px-3 text-sm"
                required
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditingEntry(null)}>
                  İptal
                </Button>
                <Button type="submit" isLoading={updateMutation.isPending}>
                  Kaydet
                </Button>
              </div>
            </form>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

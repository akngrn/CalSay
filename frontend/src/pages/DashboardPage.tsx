import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { apiRequest } from '../services/api';
import { MEAL_LABELS, MealEntryItem, MealType, formatNutrient, getTodayIsoDate } from '../types/nutrition';

interface DashboardResponse {
  date: string;
  streakDays: number;
  goals: {
    dailyCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    dailyWaterMl: number;
    targetWeightKg: number | null;
  };
  calories: {
    target: number;
    consumed: number;
    burned: number;
    remaining: number;
  };
  macros: {
    protein: { consumed: number; target: number };
    carbs: { consumed: number; target: number };
    fat: { consumed: number; target: number };
  };
  water: {
    consumedMl: number;
    targetMl: number;
    logs: Array<{ id: string; amountMl: number; loggedAt: string }>;
  };
  exercises: {
    burnedCalories: number;
    logs: Array<{
      id: string;
      name: string;
      durationMin: number;
      caloriesBurned: number;
    }>;
  };
  meals: Array<{
    mealType: MealType;
    calories: number;
    entryCount: number;
    entries: MealEntryItem[];
  }>;
  last7Days: Array<{
    date: string;
    label: string;
    consumed: number;
    target: number;
  }>;
  weight: {
    currentKg: number | null;
    changeKg: number | null;
    eta: {
      targetKg: number;
      remainingKg: number;
      weeklyKgChange: number;
      estimatedWeeks: number;
      estimatedDate: string;
    } | null;
  };
}

function MacroProgress({
  label,
  consumed,
  target,
  color,
}: {
  label: string;
  consumed: number;
  target: number;
  color: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--color-text-primary)]">{label}</span>
        <span className="tabular-nums text-[var(--color-text-secondary)]">
          <strong className="text-[var(--color-text-primary)]">{Math.round(consumed)}</strong> /{' '}
          {target} g
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(getTodayIsoDate());
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [expandedMeals, setExpandedMeals] = useState<Record<string, boolean>>({});
  const [exName, setExName] = useState('');
  const [exDuration, setExDuration] = useState('30');
  const [exCalories, setExCalories] = useState('200');

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', date],
    queryFn: () => apiRequest<DashboardResponse>(`/dashboard?date=${date}`),
  });

  const waterMutation = useMutation({
    mutationFn: (amountMl: number) =>
      apiRequest('/water', {
        method: 'POST',
        body: JSON.stringify({ amountMl, date }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', date] });
    },
  });

  const exerciseMutation = useMutation({
    mutationFn: () =>
      apiRequest('/dashboard/exercises', {
        method: 'POST',
        body: JSON.stringify({
          name: exName.trim(),
          durationMin: Number(exDuration),
          caloriesBurned: Number(exCalories),
          date,
        }),
      }),
    onSuccess: () => {
      setShowExerciseModal(false);
      setExName('');
      queryClient.invalidateQueries({ queryKey: ['dashboard', date] });
    },
  });

  const deleteExerciseMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/dashboard/exercises/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', date] });
    },
  });

  const deleteMealEntryMutation = useMutation({
    mutationFn: (entryId: string) =>
      apiRequest(`/meals/entries/${entryId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', date] });
      queryClient.invalidateQueries({ queryKey: ['diary'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });

  const deleteWaterMutation = useMutation({
    mutationFn: (waterId: string) =>
      apiRequest(`/water/${waterId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', date] });
    },
  });

  const data = dashboardQuery.data;

  const calTarget = data?.calories.target ?? 2000;
  const calConsumed = data?.calories.consumed ?? 0;
  const calBurned = data?.calories.burned ?? 0;
  const calRemaining = data?.calories.remaining ?? 2000;
  const calNet = Math.max(0, calConsumed - calBurned);
  const calPct = calTarget > 0 ? Math.min(100, Math.round((calNet / calTarget) * 100)) : 0;

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (calPct / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
              Günlük Özet
            </h1>
            {data ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-primary-text)]">
                <Flame className="h-3.5 w-3.5 text-orange-500" />
                {data.streakDays > 0 ? `${data.streakDays} Günlük Seri` : 'Seri başlat'}
              </span>
            ) : null}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--color-text-secondary)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary)]" />
            {data
              ? data.macros.protein.target > 0 && data.macros.protein.consumed >= data.macros.protein.target
                ? 'Harika! Günlük protein hedefinizi tamamladınız.'
                : `Protein hedefi için ${Math.max(0, Math.round(data.macros.protein.target - data.macros.protein.consumed))} g, kalori hedefi için ${Math.max(0, calRemaining)} kcal kaldı.`
              : 'Kalori, makro, su ve günlük gelişiminiz tek ekranda.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-medium"
          />
          <Link
            to={`/foods?date=${date}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 text-sm font-medium text-white hover:bg-[var(--color-primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            Besin Ekle
          </Link>
        </div>
      </div>

      {/* Main Calorie & Macro Card */}
      <Card className="p-6">
        <div className="grid items-center gap-6 md:grid-cols-12">
          {/* Calorie Ring */}
          <div className="flex flex-col items-center justify-center md:col-span-5">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg className="h-40 w-40 -rotate-90" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="var(--color-surface-muted)"
                  strokeWidth="12"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={calRemaining < 0 ? 'var(--color-danger)' : 'var(--color-primary)'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                  {calRemaining >= 0 ? 'Kalan' : 'Aşılan'}
                </span>
                <span className="text-2xl font-bold tabular-nums text-[var(--color-text-primary)]">
                  {Math.abs(calRemaining)}
                </span>
                <span className="text-[11px] text-[var(--color-text-secondary)]">kcal</span>
              </div>
            </div>

            <div className="mt-4 grid w-full max-w-xs grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[var(--color-bg)] p-2">
                <p className="text-[11px] text-[var(--color-text-secondary)]">Hedef</p>
                <p className="text-sm font-bold tabular-nums">{calTarget}</p>
              </div>
              <div className="rounded-xl bg-[var(--color-bg)] p-2">
                <p className="text-[11px] text-[var(--color-text-secondary)]">Alınan</p>
                <p className="text-sm font-bold tabular-nums">{calConsumed}</p>
              </div>
              <div className="rounded-xl bg-[var(--color-bg)] p-2">
                <p className="text-[11px] text-[var(--color-text-secondary)]">Yakılan</p>
                <p className="text-sm font-bold tabular-nums text-[var(--color-primary)]">{calBurned}</p>
              </div>
            </div>
          </div>

          {/* Macros */}
          <div className="space-y-4 md:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--color-text-primary)]">
                Makro Dağılımı
              </h2>
              <button
                type="button"
                onClick={() => setShowExerciseModal(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
              >
                <Flame className="h-3.5 w-3.5 text-orange-500" />
                Egzersiz Ekle
              </button>
            </div>

            <MacroProgress
              label="Protein"
              consumed={data?.macros.protein.consumed ?? 0}
              target={data?.macros.protein.target ?? 150}
              color="var(--color-protein)"
            />
            <MacroProgress
              label="Karbonhidrat"
              consumed={data?.macros.carbs.consumed ?? 0}
              target={data?.macros.carbs.target ?? 200}
              color="var(--color-carbs)"
            />
            <MacroProgress
              label="Yağ"
              consumed={data?.macros.fat.consumed ?? 0}
              target={data?.macros.fat.target ?? 65}
              color="var(--color-fat)"
            />

            {data && data.exercises.logs.length > 0 ? (
              <div className="pt-2">
                <p className="mb-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
                  Bugünkü Egzersizler
                </p>
                <div className="flex flex-wrap gap-2">
                  {data.exercises.logs.map((ex) => (
                    <span
                      key={ex.id}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-700"
                    >
                      {ex.name} ({ex.durationMin} dk · -{ex.caloriesBurned} kcal)
                      <button
                        type="button"
                        onClick={() => deleteExerciseMutation.mutate(ex.id)}
                        className="cursor-pointer hover:text-red-600"
                        aria-label="Egzersizi sil"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Secondary Grid: Meals + Water & Weight */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daily Meals */}
        <Card className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Utensils className="h-4.5 w-4.5 text-[var(--color-primary)]" />
              <h2 className="text-base font-bold">Günlük Öğünler</h2>
            </div>
            <Link to="/diary" className="text-xs font-semibold text-[var(--color-primary)] hover:underline">
              Tüm Günlük →
            </Link>
          </div>

          <div className="divide-y divide-[var(--color-border)]">
            {(data?.meals ?? []).map((m) => {
              const isExpanded = Boolean(expandedMeals[m.mealType]);
              return (
                <div key={m.mealType} className="py-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        m.entryCount > 0 &&
                        setExpandedMeals((prev) => ({ ...prev, [m.mealType]: !prev[m.mealType] }))
                      }
                      className={`flex items-center gap-2 text-left ${
                        m.entryCount > 0 ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div>
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          {MEAL_LABELS[m.mealType]}
                          {m.entryCount > 0 ? (
                            isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5 text-[var(--color-text-secondary)]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[var(--color-text-secondary)]" />
                            )
                          ) : null}
                        </p>
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          {m.entryCount} kayıt
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold tabular-nums">{m.calories} kcal</span>
                      <Link
                        to={`/foods?meal=${m.mealType}&date=${date}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-text-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary-text)]"
                        aria-label={`${MEAL_LABELS[m.mealType]} ekle`}
                      >
                        <Plus className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>

                  {isExpanded && m.entries?.length > 0 ? (
                    <div className="mt-2.5 space-y-1.5 rounded-xl bg-[var(--color-bg)] p-2.5">
                      {m.entries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-[var(--color-text-primary)]">
                              {entry.foodName}
                            </p>
                            <p className="text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                              {entry.grams} g{entry.servingLabel ? ` (${entry.servingLabel})` : ''} ·{' '}
                              {formatNutrient(entry.calories, ' kcal')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteMealEntryMutation.mutate(entry.id)}
                            disabled={deleteMealEntryMutation.isPending}
                            className="cursor-pointer rounded-lg p-1.5 text-[var(--color-text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                            title="Besini sil"
                            aria-label="Besini sil"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Water & Weight */}
        <div className="space-y-6 lg:col-span-5">
          {/* Water */}
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplets className="h-4.5 w-4.5 text-sky-500" />
                <h2 className="text-base font-bold">Su Tüketimi</h2>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[var(--color-text-secondary)]">
                {data?.water.consumedMl ?? 0} / {data?.water.targetMl ?? 2500} ml
              </span>
            </div>

            <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
              <div
                className="h-full rounded-full bg-sky-500 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      ((data?.water.consumedMl ?? 0) / (data?.water.targetMl || 2500)) * 100,
                    ),
                  )}%`,
                }}
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => waterMutation.mutate(250)}
                disabled={waterMutation.isPending}
              >
                +250 ml
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => waterMutation.mutate(500)}
                disabled={waterMutation.isPending}
              >
                +500 ml
              </Button>
              {data && data.water.logs.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteWaterMutation.mutate(data.water.logs[0].id)}
                  disabled={deleteWaterMutation.isPending}
                  title={`Son eklenen ${data.water.logs[0].amountMl} ml suyu geri al`}
                  aria-label="Son suyu geri al"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
          </Card>

          {/* Weight */}
          <Card>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="h-4.5 w-4.5 text-[var(--color-primary)]" />
                <h2 className="text-base font-bold">Güncel Kilo</h2>
              </div>
              <Link to="/progress" className="text-xs font-semibold text-[var(--color-primary)] hover:underline">
                Güncelle →
              </Link>
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <p className="text-2xl font-bold tabular-nums">
                {data?.weight.currentKg !== null && data?.weight.currentKg !== undefined
                  ? `${data.weight.currentKg} kg`
                  : 'Kayıt yok'}
              </p>
              {data?.weight.changeKg !== null && data?.weight.changeKg !== undefined ? (
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums ${
                    data.weight.changeKg <= 0
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {data.weight.changeKg > 0 ? `+${data.weight.changeKg}` : data.weight.changeKg} kg
                </span>
              ) : null}
            </div>

            {data?.weight.eta ? (
              <p className="mt-2.5 rounded-xl bg-[var(--color-bg)] px-3 py-2 text-xs text-[var(--color-text-secondary)]">
                Hedef <strong className="text-[var(--color-text-primary)]">{data.weight.eta.targetKg} kg</strong>:{' '}
                haftalık {Math.abs(data.weight.eta.weeklyKgChange)} kg tempo ile tahmini{' '}
                <strong className="text-[var(--color-primary)]">
                  ~{data.weight.eta.estimatedWeeks} hafta
                </strong>{' '}
                (
                {new Date(data.weight.eta.estimatedDate).toLocaleDateString('tr-TR', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
                )
              </p>
            ) : null}
          </Card>
        </div>
      </div>

      {/* Last 7 Days Chart */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Son 7 Günün Kalori Grafiği</h2>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Günlük alınan kalori ve hedef karşılaştırması
            </p>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.last7Days ?? []} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(val: number) => [`${val} kcal`, 'Alınan']}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <ReferenceLine y={calTarget} stroke="#94A3B8" strokeDasharray="4 4" />
              <Bar dataKey="consumed" fill="var(--color-primary)" radius={[8, 8, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Quick Exercise Modal */}
      {showExerciseModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="w-full max-w-md">
            <h3 className="text-base font-bold">Egzersiz Ekle</h3>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Yakılan tahmini kalori günlük hedefinize eklenir.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (exName.trim().length >= 2) {
                  exerciseMutation.mutate();
                }
              }}
              className="mt-4 space-y-3"
            >
              <Input
                label="Egzersiz Adı"
                placeholder="Örn. Tempolu Yürüyüş"
                value={exName}
                onChange={(e) => setExName(e.target.value)}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Süre (dk)"
                  type="number"
                  min="1"
                  max="1440"
                  value={exDuration}
                  onChange={(e) => setExDuration(e.target.value)}
                  required
                />
                <Input
                  label="Yakılan (kcal)"
                  type="number"
                  min="1"
                  max="5000"
                  value={exCalories}
                  onChange={(e) => setExCalories(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowExerciseModal(false)}
                >
                  İptal
                </Button>
                <Button type="submit" isLoading={exerciseMutation.isPending}>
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

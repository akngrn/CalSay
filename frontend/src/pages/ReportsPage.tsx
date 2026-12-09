import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '../components/ui/Card';
import { apiRequest } from '../services/api';
import { MEAL_LABELS, MealType } from '../types/nutrition';

interface ReportsResponse {
  days: number;
  activeDaysCount: number;
  averages: {
    dailyCalories: number;
    weeklyCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  goalConsistencyPct: number;
  weightChangeKg: number | null;
  mealDistribution: Array<{
    mealType: MealType;
    calories: number;
    percentage: number;
  }>;
}

export function ReportsPage() {
  const [days, setDays] = useState(30);

  const reportsQuery = useQuery({
    queryKey: ['reports', days],
    queryFn: () => apiRequest<ReportsResponse>(`/reports?days=${days}`),
  });

  const data = reportsQuery.data;

  const chartData = (data?.mealDistribution ?? []).map((item) => ({
    name: MEAL_LABELS[item.mealType],
    calories: item.calories,
    percentage: item.percentage,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Raporlar
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Kalori ortalamaları, makro dağılımları ve hedef tutarlılığı analizi.
          </p>
        </div>

        <div className="flex gap-1.5">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                days === d
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
              }`}
            >
              Son {d} Gün
            </button>
          ))}
        </div>
      </div>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Günlük Kalori Ort.</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {data?.averages.dailyCalories ?? 0} kcal
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Son 7 Gün Ort.</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {data?.averages.weeklyCalories ?? 0} kcal
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Hedef Tutarlılığı</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--color-primary)]">
            %{data?.goalConsistencyPct ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Dönem Kilo Değişimi</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {data?.weightChangeKg !== null && data?.weightChangeKg !== undefined
              ? `${data.weightChangeKg > 0 ? '+' : ''}${data.weightChangeKg} kg`
              : '—'}
          </p>
        </Card>
      </div>

      {/* Macro Averages & Meal Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <h2 className="mb-4 text-base font-bold">Günlük Makro Ortalamaları</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-[var(--color-bg)] p-3.5">
              <span className="text-sm font-medium text-[var(--color-protein)]">Protein Ortalaması</span>
              <span className="text-base font-bold tabular-nums">
                {data?.averages.proteinG ?? 0} g
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[var(--color-bg)] p-3.5">
              <span className="text-sm font-medium text-[var(--color-carbs)]">Karbonhidrat Ortalaması</span>
              <span className="text-base font-bold tabular-nums">
                {data?.averages.carbsG ?? 0} g
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[var(--color-bg)] p-3.5">
              <span className="text-sm font-medium text-[var(--color-fat)]">Yağ Ortalaması</span>
              <span className="text-base font-bold tabular-nums">
                {data?.averages.fatG ?? 0} g
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Son {days} gün içinde aktif kayıt girilen gün sayısı:{' '}
              <strong>{data?.activeDaysCount ?? 0}</strong>
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <h2 className="mb-4 text-base font-bold">Öğün Bazlı Kalori Dağılımı</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(val: number, _name: string, props: { payload?: { percentage?: number } }) => [
                    `${val} kcal (%${props.payload?.percentage ?? 0})`,
                    'Toplam',
                  ]}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Bar dataKey="calories" fill="var(--color-primary)" radius={[8, 8, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}

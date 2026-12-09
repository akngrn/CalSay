import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Ruler, Scale, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { apiRequest } from '../services/api';

interface ProgressResponse {
  range: string;
  summary: {
    startWeightKg: number | null;
    currentWeightKg: number | null;
    targetWeightKg: number | null;
    totalChangeKg: number | null;
    latestMeasurement: {
      waistCm: number | null;
      hipCm: number | null;
      chestCm: number | null;
      bodyFatPct: number | null;
      recordedAt: string;
    } | null;
  };
  weightSeries: Array<{
    id: string;
    weightKg: number;
    note: string | null;
    recordedAt: string;
    dateLabel: string;
  }>;
  measurements: Array<{
    id: string;
    waistCm: number | null;
    hipCm: number | null;
    chestCm: number | null;
    bodyFatPct: number | null;
    recordedAt: string;
  }>;
}

const RANGES = [
  { id: '7d', label: '7 Gün' },
  { id: '30d', label: '30 Gün' },
  { id: '3m', label: '3 Ay' },
  { id: '6m', label: '6 Ay' },
  { id: 'all', label: 'Tümü' },
];

export function ProgressPage() {
  const queryClient = useQueryClient();
  const [range, setRange] = useState('30d');
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showMeasureModal, setShowMeasureModal] = useState(false);

  const [weightKg, setWeightKg] = useState('');
  const [weightNote, setWeightNote] = useState('');

  const [waistCm, setWaistCm] = useState('');
  const [hipCm, setHipCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');

  const progressQuery = useQuery({
    queryKey: ['progress', range],
    queryFn: () => apiRequest<ProgressResponse>(`/progress?range=${range}`),
  });

  const addWeightMutation = useMutation({
    mutationFn: () =>
      apiRequest('/progress/weight', {
        method: 'POST',
        body: JSON.stringify({
          weightKg: Number(weightKg),
          note: weightNote.trim() || null,
        }),
      }),
    onSuccess: () => {
      setShowWeightModal(false);
      setWeightKg('');
      setWeightNote('');
      queryClient.invalidateQueries({ queryKey: ['progress'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteWeightMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/progress/weight/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['progress'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const addMeasureMutation = useMutation({
    mutationFn: () =>
      apiRequest('/progress/measurements', {
        method: 'POST',
        body: JSON.stringify({
          waistCm: waistCm ? Number(waistCm) : null,
          hipCm: hipCm ? Number(hipCm) : null,
          chestCm: chestCm ? Number(chestCm) : null,
          bodyFatPct: bodyFatPct ? Number(bodyFatPct) : null,
        }),
      }),
    onSuccess: () => {
      setShowMeasureModal(false);
      setWaistCm('');
      setHipCm('');
      setChestCm('');
      setBodyFatPct('');
      queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });

  const summary = progressQuery.data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            İlerlemem
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Kilo değişiminizi ve vücut ölçümlerinizi zaman içinde takip edin.
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowMeasureModal(true)}>
            <Ruler className="h-4 w-4" />
            Ölçüm Ekle
          </Button>
          <Button size="sm" onClick={() => setShowWeightModal(true)}>
            <Plus className="h-4 w-4" />
            Kilo Ekle
          </Button>
        </div>
      </div>

      {/* Weight Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Başlangıç Kilosu</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {summary?.startWeightKg !== null && summary?.startWeightKg !== undefined
              ? `${summary.startWeightKg} kg`
              : '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Güncel Kilo</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--color-primary)]">
            {summary?.currentWeightKg !== null && summary?.currentWeightKg !== undefined
              ? `${summary.currentWeightKg} kg`
              : '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Hedef Kilo</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {summary?.targetWeightKg !== null && summary?.targetWeightKg !== undefined
              ? `${summary.targetWeightKg} kg`
              : '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--color-text-secondary)]">Toplam Değişim</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {summary?.totalChangeKg !== null && summary?.totalChangeKg !== undefined
              ? `${summary.totalChangeKg > 0 ? '+' : ''}${summary.totalChangeKg} kg`
              : '—'}
          </p>
        </Card>
      </div>

      {/* Weight Chart */}
      <Card>
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Scale className="h-4.5 w-4.5 text-[var(--color-primary)]" />
            <h2 className="text-base font-bold">Kilo Değişim Grafiği</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  range === r.id
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:bg-slate-200'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {(progressQuery.data?.weightSeries.length ?? 0) === 0 ? (
          <p className="py-12 text-center text-sm text-[var(--color-text-secondary)]">
            Bu zaman aralığında kilo kaydı bulunmuyor.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={progressQuery.data?.weightSeries ?? []} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="dateLabel" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val: number) => [`${val} kg`, 'Kilo']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="weightKg"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: 'var(--color-primary)' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Body Measurements + Recent Weight History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-bold">Son Vücut Ölçümleri</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[var(--color-bg)] p-3">
              <p className="text-xs text-[var(--color-text-secondary)]">Yağ Oranı</p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {summary?.latestMeasurement?.bodyFatPct != null
                  ? `%${summary.latestMeasurement.bodyFatPct}`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--color-bg)] p-3">
              <p className="text-xs text-[var(--color-text-secondary)]">Bel Çevresi</p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {summary?.latestMeasurement?.waistCm != null
                  ? `${summary.latestMeasurement.waistCm} cm`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--color-bg)] p-3">
              <p className="text-xs text-[var(--color-text-secondary)]">Kalça Çevresi</p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {summary?.latestMeasurement?.hipCm != null
                  ? `${summary.latestMeasurement.hipCm} cm`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--color-bg)] p-3">
              <p className="text-xs text-[var(--color-text-secondary)]">Göğüs Çevresi</p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {summary?.latestMeasurement?.chestCm != null
                  ? `${summary.latestMeasurement.chestCm} cm`
                  : '—'}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold">Kilo Geçmişi</h2>
          {(progressQuery.data?.weightSeries.length ?? 0) === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Kayıt bulunmuyor.</p>
          ) : (
            <div className="max-h-56 divide-y divide-[var(--color-border)] overflow-y-auto">
              {[...(progressQuery.data?.weightSeries ?? [])].reverse().map((w) => (
                <div key={w.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-semibold tabular-nums">{w.weightKg} kg</span>
                    {w.note ? (
                      <span className="ml-2 text-xs text-[var(--color-text-secondary)]">
                        · {w.note}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--color-text-secondary)]">{w.dateLabel}</span>
                    <button
                      type="button"
                      onClick={() => deleteWeightMutation.mutate(w.id)}
                      className="cursor-pointer rounded-lg p-1 text-[var(--color-text-secondary)] hover:bg-red-500/10 hover:text-red-600"
                      aria-label="Sil"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Add Weight Modal */}
      {showWeightModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="w-full max-w-sm">
            <h3 className="text-base font-bold">Yeni Kilo Kaydı</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addWeightMutation.mutate();
              }}
              className="mt-4 space-y-3"
            >
              <Input
                label="Kilo (kg)"
                type="number"
                step="0.1"
                min="25"
                max="400"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                required
              />
              <Input
                label="Not (İsteğe bağlı)"
                placeholder="Örn. Sabah aç karnına"
                value={weightNote}
                onChange={(e) => setWeightNote(e.target.value)}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowWeightModal(false)}>
                  İptal
                </Button>
                <Button type="submit" isLoading={addWeightMutation.isPending}>
                  Kaydet
                </Button>
              </div>
            </form>
          </Card>
        </div>
      ) : null}

      {/* Add Measurement Modal */}
      {showMeasureModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <Card className="w-full max-w-md">
            <h3 className="text-base font-bold">Yeni Vücut Ölçümü</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMeasureMutation.mutate();
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Bel (cm)"
                  type="number"
                  step="0.5"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                />
                <Input
                  label="Kalça (cm)"
                  type="number"
                  step="0.5"
                  value={hipCm}
                  onChange={(e) => setHipCm(e.target.value)}
                />
                <Input
                  label="Göğüs (cm)"
                  type="number"
                  step="0.5"
                  value={chestCm}
                  onChange={(e) => setChestCm(e.target.value)}
                />
                <Input
                  label="Yağ Oranı (%)"
                  type="number"
                  step="0.1"
                  value={bodyFatPct}
                  onChange={(e) => setBodyFatPct(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowMeasureModal(false)}
                >
                  İptal
                </Button>
                <Button type="submit" isLoading={addMeasureMutation.isPending}>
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

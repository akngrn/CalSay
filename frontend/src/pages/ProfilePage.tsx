import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, Info, ShieldAlert, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { apiRequest, ApiError } from '../services/api';

interface GoalPlan {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

interface ProfileResponse {
  user: { id: string; name: string; email: string };
  profile: {
    age: number | null;
    gender: 'male' | 'female' | 'other' | null;
    heightCm: number | null;
    currentWeightKg: number | null;
    bodyFatPct: number | null;
    activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active' | null;
  } | null;
  goals: {
    dailyCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    targetWeightKg: number | null;
    dailyWaterMl: number;
  } | null;
  estimate: {
    bmr: number;
    tdee: number;
    isEstimate: boolean;
    minSafeCalories: number;
    goalPlans: {
      lose: GoalPlan;
      maintain: GoalPlan;
      gain: GoalPlan;
    };
  } | null;
}

const ACTIVITY_OPTIONS = [
  { value: 'sedentary', label: 'Hareketsiz (Masa başı)' },
  { value: 'light', label: 'Az Aktif (Haftada 1-3 gün)' },
  { value: 'moderate', label: 'Orta Aktif (Haftada 3-5 gün)' },
  { value: 'active', label: 'Çok Aktif (Haftada 6-7 gün)' },
  { value: 'very_active', label: 'Aşırı Aktif (Fiziksel iş / çift antrenman)' },
];

export function ProfilePage() {
  const queryClient = useQueryClient();
  const outletContext = useOutletContext<{ openOnboardingWizard?: () => void } | null>();
  const profileQuery = useQuery({
    queryKey: ['user-profile'],
    queryFn: () => apiRequest<ProfileResponse>('/users/me'),
  });

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [heightCm, setHeightCm] = useState('');
  const [currentWeightKg, setCurrentWeightKg] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [activityLevel, setActivityLevel] = useState('moderate');

  const [dailyCalories, setDailyCalories] = useState('2000');
  const [proteinG, setProteinG] = useState('150');
  const [carbsG, setCarbsG] = useState('200');
  const [fatG, setFatG] = useState('65');
  const [targetWeightKg, setTargetWeightKg] = useState('');
  const [dailyWaterMl, setDailyWaterMl] = useState('2500');

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showBodyFatCalc, setShowBodyFatCalc] = useState(false);
  const [neckCm, setNeckCm] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [hipCm, setHipCm] = useState('');
  const [bodyFatCalcError, setBodyFatCalcError] = useState<string | null>(null);

  useEffect(() => {
    const data = profileQuery.data;
    if (!data) return;
    setName(data.user.name || '');
    setAge(data.profile?.age ? String(data.profile.age) : '');
    setGender(data.profile?.gender || '');
    setHeightCm(data.profile?.heightCm ? String(data.profile.heightCm) : '');
    setCurrentWeightKg(data.profile?.currentWeightKg ? String(data.profile.currentWeightKg) : '');
    setBodyFatPct(data.profile?.bodyFatPct ? String(data.profile.bodyFatPct) : '');
    setActivityLevel(data.profile?.activityLevel || 'moderate');

    if (data.goals) {
      setDailyCalories(String(data.goals.dailyCalories));
      setProteinG(String(data.goals.proteinG));
      setCarbsG(String(data.goals.carbsG));
      setFatG(String(data.goals.fatG));
      setTargetWeightKg(data.goals.targetWeightKg ? String(data.goals.targetWeightKg) : '');
      setDailyWaterMl(String(data.goals.dailyWaterMl));
    }
  }, [profileQuery.data]);

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      apiRequest<ProfileResponse>('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          age: age ? Number(age) : null,
          gender: gender || null,
          heightCm: heightCm ? Number(heightCm) : null,
          currentWeightKg: currentWeightKg ? Number(currentWeightKg) : null,
          bodyFatPct: bodyFatPct ? Number(bodyFatPct) : null,
          activityLevel,
        }),
      }),
    onSuccess: () => {
      setError(null);
      setMessage('Profil bilgileriniz güncellendi.');
      queryClient.invalidateQueries({ queryKey: ['user-profile'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => {
      setMessage(null);
      setError(err instanceof ApiError ? err.message : 'Profil kaydedilemedi.');
    },
  });

  const saveGoalsMutation = useMutation({
    mutationFn: () =>
      apiRequest<ProfileResponse>('/users/goals', {
        method: 'PATCH',
        body: JSON.stringify({
          dailyCalories: Number(dailyCalories),
          proteinG: Number(proteinG),
          carbsG: Number(carbsG),
          fatG: Number(fatG),
          targetWeightKg: targetWeightKg ? Number(targetWeightKg) : null,
          dailyWaterMl: Number(dailyWaterMl) || 2500,
        }),
      }),
    onSuccess: () => {
      setError(null);
      setMessage('Hedefleriniz güncellendi (geçmiş günlük kayıtlarınız korunur).');
      queryClient.invalidateQueries({ queryKey: ['user-profile'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => {
      setMessage(null);
      setError(err instanceof ApiError ? err.message : 'Hedefler kaydedilemedi.');
    },
  });

  const estimate = profileQuery.data?.estimate;

  const applyGoalPlan = (plan: GoalPlan, label: string) => {
    setDailyCalories(String(plan.calories));
    setProteinG(String(plan.proteinG));
    setCarbsG(String(plan.carbsG));
    setFatG(String(plan.fatG));
    setError(null);
    setMessage(
      `${label} planı (${plan.calories} kcal · P:${plan.proteinG}g K:${plan.carbsG}g Y:${plan.fatG}g) hedeflere aktarıldı. Kaydetmek için "Hedefleri Kaydet"e basın.`,
    );
  };

  const calculateBodyFatNavy = () => {
    setBodyFatCalcError(null);
    const h = Number(heightCm);
    const n = Number(neckCm);
    const w = Number(waistCm);
    const hip = Number(hipCm);

    if (!h || h <= 0) {
      setBodyFatCalcError('Önce yukarıdaki "Boy (cm)" alanını doldurun.');
      return;
    }
    if (!gender) {
      setBodyFatCalcError('Önce "Cinsiyet" seçin.');
      return;
    }
    if (!n || n <= 0 || !w || w <= 0) {
      setBodyFatCalcError('Boyun ve bel çevresi değerlerini girin.');
      return;
    }

    let pct: number;
    if (gender === 'female') {
      if (!hip || hip <= 0) {
        setBodyFatCalcError('Kadınlar için kalça çevresi (cm) gereklidir.');
        return;
      }
      if (w + hip <= n) {
        setBodyFatCalcError('Bel + kalça ölçüsü boyun ölçüsünden büyük olmalıdır.');
        return;
      }
      pct =
        495 /
          (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h)) -
        450;
    } else {
      if (w <= n) {
        setBodyFatCalcError('Bel ölçüsü boyun ölçüsünden büyük olmalıdır.');
        return;
      }
      pct =
        495 /
          (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) -
        450;
    }

    const rounded = Math.max(2, Math.min(70, Math.round(pct * 10) / 10));
    setBodyFatPct(String(rounded));
    setShowBodyFatCalc(false);
    setMessage(`Tahmini yağ oranı %${rounded} olarak hesaplandı. "Profili Kaydet" ile kaydedebilirsiniz.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Profil & Ayarlar
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Kişisel ölçümlerinizi güncelleyin, BMR/TDEE tahmini alın ve günlük hedeflerinizi belirleyin.
          </p>
        </div>
        {outletContext?.openOnboardingWizard ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={outletContext.openOnboardingWizard}
          >
            <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
            Kurulum Sihirbazı
          </Button>
        ) : null}
      </div>

      {message ? (
        <div className="rounded-2xl border border-[var(--color-primary)]/30 bg-[var(--color-primary-soft)] px-4 py-3 text-sm text-[var(--color-primary-text)]">
          {message}
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700">
          <ShieldAlert className="h-4.5 w-4.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* BMR / TDEE Estimate Banner */}
      <Card>
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Mifflin-St Jeor BMR & TDEE Tahmini</h2>
              {estimate ? (
                <p className="mt-0.5 text-sm text-[var(--color-text-secondary)] tabular-nums">
                  Bazal Metabolizma (BMR):{' '}
                  <strong className="text-[var(--color-text-primary)]">{estimate.bmr} kcal</strong> ·
                  Günlük Tahmini İhtiyaç (TDEE):{' '}
                  <strong className="text-[var(--color-primary)]">{estimate.tdee} kcal</strong>
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
                  Tahmin hesaplanması için yaş, cinsiyet, boy ve kilo bilgilerinizi kaydedin.
                </p>
              )}
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
                <Info className="h-3.5 w-3.5" />
                Bu değerler bilimsel formüllere dayalı tahmindir; tıbbi tavsiye yerine geçmez.
              </p>
            </div>
          </div>

          {estimate ? (
            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => applyGoalPlan(estimate.goalPlans.lose, 'Kilo Verme')}
                className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-left transition-colors hover:border-[var(--color-primary)]"
              >
                <p className="text-xs font-semibold text-[var(--color-primary-text)]">Kilo Verme (-500 kcal)</p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {estimate.goalPlans.lose.calories} kcal
                </p>
                <p className="mt-1 text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                  P: {estimate.goalPlans.lose.proteinG}g · K: {estimate.goalPlans.lose.carbsG}g · Y:{' '}
                  {estimate.goalPlans.lose.fatG}g
                </p>
              </button>

              <button
                type="button"
                onClick={() => applyGoalPlan(estimate.goalPlans.maintain, 'Kilo Koruma')}
                className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-left transition-colors hover:border-[var(--color-primary)]"
              >
                <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                  Kilo Koruma (TDEE)
                </p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {estimate.goalPlans.maintain.calories} kcal
                </p>
                <p className="mt-1 text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                  P: {estimate.goalPlans.maintain.proteinG}g · K:{' '}
                  {estimate.goalPlans.maintain.carbsG}g · Y: {estimate.goalPlans.maintain.fatG}g
                </p>
              </button>

              <button
                type="button"
                onClick={() => applyGoalPlan(estimate.goalPlans.gain, 'Kilo Alma')}
                className="cursor-pointer rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-left transition-colors hover:border-[var(--color-primary)]"
              >
                <p className="text-xs font-semibold text-amber-700">Kilo Alma (+350 kcal)</p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {estimate.goalPlans.gain.calories} kcal
                </p>
                <p className="mt-1 text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                  P: {estimate.goalPlans.gain.proteinG}g · K: {estimate.goalPlans.gain.carbsG}g · Y:{' '}
                  {estimate.goalPlans.gain.fatG}g
                </p>
              </button>
            </div>
          ) : null}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Form */}
        <Card>
          <h2 className="mb-4 text-base font-bold">Kişisel Bilgiler</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProfileMutation.mutate();
            }}
            className="space-y-4"
          >
            <Input
              label="Ad Soyad"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Yaş"
                type="number"
                min="13"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-[var(--color-text-primary)]">
                  Cinsiyet
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as typeof gender)}
                  className="h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                >
                  <option value="">Seçiniz</option>
                  <option value="male">Erkek</option>
                  <option value="female">Kadın</option>
                  <option value="other">Diğer</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Input
                label="Boy (cm)"
                type="number"
                step="0.5"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
              <Input
                label="Kilo (kg)"
                type="number"
                step="0.1"
                value={currentWeightKg}
                onChange={(e) => setCurrentWeightKg(e.target.value)}
              />
              <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="whitespace-nowrap text-sm font-medium text-[var(--color-text-primary)]">
                    Yağ Oranı (%)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowBodyFatCalc((v) => !v)}
                    className="cursor-pointer whitespace-nowrap text-xs font-semibold text-[var(--color-primary)] hover:underline"
                  >
                    {showBodyFatCalc ? 'Gizle' : 'Ölçü ile Hesapla'}
                  </button>
                </div>
                <Input
                  type="number"
                  step="0.1"
                  value={bodyFatPct}
                  onChange={(e) => setBodyFatPct(e.target.value)}
                />
              </div>
            </div>

            {showBodyFatCalc ? (
              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                  Yağ Oranı Hesaplayıcı (US Navy Metodu)
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Input
                    label="Boyun (cm)"
                    type="number"
                    step="0.5"
                    value={neckCm}
                    onChange={(e) => setNeckCm(e.target.value)}
                  />
                  <Input
                    label="Bel (cm)"
                    type="number"
                    step="0.5"
                    value={waistCm}
                    onChange={(e) => setWaistCm(e.target.value)}
                  />
                  {gender === 'female' ? (
                    <Input
                      label="Kalça (cm)"
                      type="number"
                      step="0.5"
                      value={hipCm}
                      onChange={(e) => setHipCm(e.target.value)}
                    />
                  ) : null}
                </div>
                {bodyFatCalcError ? (
                  <p className="text-xs text-red-600">{bodyFatCalcError}</p>
                ) : null}
                <Button type="button" variant="secondary" size="sm" onClick={calculateBodyFatNavy}>
                  Yağ Oranını Hesapla
                </Button>
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[var(--color-text-primary)]">
                Aktivite Düzeyi
              </label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value)}
                className="h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
              >
                {ACTIVITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" isLoading={saveProfileMutation.isPending}>
              Profili Kaydet
            </Button>
          </form>
        </Card>

        {/* Goals Form */}
        <Card>
          <h2 className="mb-4 text-base font-bold">Günlük Kalori & Makro Hedefleri</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveGoalsMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Günlük Kalori (kcal)"
                type="number"
                min="1200"
                max="10000"
                value={dailyCalories}
                onChange={(e) => setDailyCalories(e.target.value)}
                required
              />
              <Input
                label="Hedef Kilo (kg)"
                type="number"
                step="0.1"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Protein (g)"
                type="number"
                min="20"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
                required
              />
              <Input
                label="Karb (g)"
                type="number"
                min="20"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
                required
              />
              <Input
                label="Yağ (g)"
                type="number"
                min="15"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
                required
              />
            </div>

            <Input
              label="Günlük Su Hedefi (ml)"
              type="number"
              min="500"
              max="10000"
              step="100"
              value={dailyWaterMl}
              onChange={(e) => setDailyWaterMl(e.target.value)}
              required
            />

            <Button type="submit" isLoading={saveGoalsMutation.isPending}>
              Hedefleri Kaydet
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

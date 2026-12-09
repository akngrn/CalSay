import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Droplets,
  Flame,
  Leaf,
  Scale,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest, ApiError } from '../../services/api';
import { AuthUser, UserProfile } from '../../types/auth';
import { AppTourContent } from '../AppTourModal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

type Gender = 'male' | 'female' | 'other';
type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
type GoalDirection = 'lose' | 'maintain' | 'gain';

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const ACTIVITY_OPTIONS: Array<{
  value: ActivityLevel;
  label: string;
  desc: string;
}> = [
  { value: 'sedentary', label: 'Hareketsiz', desc: 'Masa başı iş, çok az hareket' },
  { value: 'light', label: 'Az Aktif', desc: 'Haftada 1-3 gün hafif egzersiz' },
  { value: 'moderate', label: 'Orta Aktif', desc: 'Haftada 3-5 gün düzenli egzersiz' },
  { value: 'active', label: 'Çok Aktif', desc: 'Haftada 6-7 gün yoğun antrenman' },
  { value: 'very_active', label: 'Aşırı Aktif', desc: 'Fiziksel iş veya günde çift antrenman' },
];

const GOAL_OPTIONS: Array<{
  value: GoalDirection;
  label: string;
  desc: string;
  badge: string;
}> = [
  {
    value: 'lose',
    label: 'Kilo Vermek',
    desc: 'Günlük ~500 kcal açık ile sağlıklı yağ yakımı',
    badge: 'TDEE - 500',
  },
  {
    value: 'maintain',
    label: 'Kiloyu Korumak',
    desc: 'Mevcut formunu ve enerjini dengede tut',
    badge: 'TDEE',
  },
  {
    value: 'gain',
    label: 'Kilo / Kas Kazanmak',
    desc: 'Günlük ~350 kcal fazlası ile kontrollü artış',
    badge: 'TDEE + 350',
  },
];

const GENDER_OPTIONS: Array<{ value: Gender; label: string }> = [
  { value: 'female', label: 'Kadın' },
  { value: 'male', label: 'Erkek' },
  { value: 'other', label: 'Diğer' },
];

const ONBOARDING_STORAGE_PREFIX = 'calsay_onboarding_dismissed_';

export function isProfileIncomplete(profile?: UserProfile | null): boolean {
  if (!profile) return true;
  return (
    profile.age === null ||
    profile.gender === null ||
    profile.heightCm === null ||
    profile.currentWeightKg === null
  );
}

export function isOnboardingDismissed(userId: string): boolean {
  try {
    return localStorage.getItem(`${ONBOARDING_STORAGE_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function setOnboardingDismissed(userId: string, dismissed: boolean): void {
  try {
    const key = `${ONBOARDING_STORAGE_PREFIX}${userId}`;
    if (dismissed) {
      localStorage.setItem(key, '1');
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function calculatePlanEstimate(params: {
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goalDirection: GoalDirection;
}) {
  const { age, gender, heightCm, weightKg, activityLevel, goalDirection } = params;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const bmr = Math.round(
    gender === 'male' ? base + 5 : gender === 'female' ? base - 161 : base - 78,
  );
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[activityLevel]);
  const minSafeCalories = gender === 'male' ? 1500 : 1200;

  const planConfig: Record<
    GoalDirection,
    { delta: number; pRatio: number; cRatio: number; fRatio: number }
  > = {
    lose: { delta: -500, pRatio: 0.35, cRatio: 0.35, fRatio: 0.3 },
    maintain: { delta: 0, pRatio: 0.3, cRatio: 0.4, fRatio: 0.3 },
    gain: { delta: 350, pRatio: 0.25, cRatio: 0.5, fRatio: 0.25 },
  };

  const cfg = planConfig[goalDirection];
  const dailyCalories = Math.max(minSafeCalories, Math.round(tdee + cfg.delta));
  const proteinG = Math.round((dailyCalories * cfg.pRatio) / 4);
  const carbsG = Math.round((dailyCalories * cfg.cRatio) / 4);
  const fatG = Math.round((dailyCalories * cfg.fRatio) / 9);
  const dailyWaterMl = Math.min(4500, Math.max(2000, Math.round((weightKg * 33) / 100) * 100));

  return {
    bmr,
    tdee,
    minSafeCalories,
    dailyCalories,
    proteinG,
    carbsG,
    fatG,
    dailyWaterMl,
  };
}

interface OnboardingWizardProps {
  user: AuthUser;
  onClose: () => void;
}

export function OnboardingWizard({ user, onClose }: OnboardingWizardProps) {
  const { refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Body profile
  const [gender, setGender] = useState<Gender>(user.profile?.gender ?? 'female');
  const [age, setAge] = useState(user.profile?.age ? String(user.profile.age) : '');
  const [heightCm, setHeightCm] = useState(
    user.profile?.heightCm ? String(user.profile.heightCm) : '',
  );
  const [currentWeightKg, setCurrentWeightKg] = useState(
    user.profile?.currentWeightKg ? String(user.profile.currentWeightKg) : '',
  );

  // Step 2: Activity & goal direction
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    user.profile?.activityLevel ?? 'moderate',
  );
  const [goalDirection, setGoalDirection] = useState<GoalDirection>('maintain');
  const [targetWeightKg, setTargetWeightKg] = useState(
    user.goals?.targetWeightKg ? String(user.goals.targetWeightKg) : '',
  );

  // Step 3: Editable calculated targets
  const [dailyCalories, setDailyCalories] = useState('2000');
  const [proteinG, setProteinG] = useState('150');
  const [carbsG, setCarbsG] = useState('200');
  const [fatG, setFatG] = useState('65');
  const [dailyWaterMl, setDailyWaterMl] = useState('2500');

  const estimate = useMemo(() => {
    const parsedAge = Number(age);
    const parsedHeight = Number(heightCm);
    const parsedWeight = Number(currentWeightKg);
    if (!parsedAge || !parsedHeight || !parsedWeight) return null;

    return calculatePlanEstimate({
      age: parsedAge,
      gender,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      activityLevel,
      goalDirection,
    });
  }, [age, gender, heightCm, currentWeightKg, activityLevel, goalDirection]);

  const applyCalculatedTargets = (dir: GoalDirection = goalDirection) => {
    const parsedAge = Number(age);
    const parsedHeight = Number(heightCm);
    const parsedWeight = Number(currentWeightKg);
    if (!parsedAge || !parsedHeight || !parsedWeight) return;

    const calc = calculatePlanEstimate({
      age: parsedAge,
      gender,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      activityLevel,
      goalDirection: dir,
    });

    setDailyCalories(String(calc.dailyCalories));
    setProteinG(String(calc.proteinG));
    setCarbsG(String(calc.carbsG));
    setFatG(String(calc.fatG));
    setDailyWaterMl(String(calc.dailyWaterMl));
  };

  const validateStep1 = (): boolean => {
    const parsedAge = Number(age);
    const parsedHeight = Number(heightCm);
    const parsedWeight = Number(currentWeightKg);

    if (!Number.isInteger(parsedAge) || parsedAge < 13 || parsedAge > 120) {
      setError('Lütfen 13 ile 120 arasında geçerli bir yaş girin.');
      return false;
    }
    if (!Number.isFinite(parsedHeight) || parsedHeight < 80 || parsedHeight > 260) {
      setError('Lütfen 80 ile 260 cm arasında geçerli bir boy girin.');
      return false;
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight < 25 || parsedWeight > 400) {
      setError('Lütfen 25 ile 400 kg arasında geçerli bir kilo girin.');
      return false;
    }

    setError(null);
    return true;
  };

  const validateStep2 = (): boolean => {
    if (targetWeightKg.trim() !== '') {
      const parsedTarget = Number(targetWeightKg);
      if (!Number.isFinite(parsedTarget) || parsedTarget < 30 || parsedTarget > 400) {
        setError('Hedef kilo 30 ile 400 kg arasında olmalıdır.');
        return false;
      }
    }
    setError(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1) {
      if (!validateStep1()) return;
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!validateStep2()) return;
      applyCalculatedTargets(goalDirection);
      setStep(3);
    }
  };

  const handleBack = () => {
    setError(null);
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handleSkip = () => {
    setOnboardingDismissed(user.id, true);
    onClose();
  };

  const completeMutation = useMutation({
    mutationFn: async () => {
      const parsedAge = Number(age);
      const parsedHeight = Number(heightCm);
      const parsedWeight = Number(currentWeightKg);
      const parsedCalories = Math.round(Number(dailyCalories));
      const parsedProtein = Math.round(Number(proteinG));
      const parsedCarbs = Math.round(Number(carbsG));
      const parsedFat = Math.round(Number(fatG));
      const parsedWater = Math.round(Number(dailyWaterMl)) || 2500;
      const minSafe = gender === 'male' ? 1500 : 1200;

      if (!Number.isFinite(parsedCalories) || parsedCalories < minSafe || parsedCalories > 10000) {
        throw new Error(`Günlük kalori hedefi ${minSafe} ile 10000 kcal arasında olmalıdır.`);
      }
      if (!Number.isFinite(parsedProtein) || parsedProtein < 20 || parsedProtein > 600) {
        throw new Error('Protein hedefi 20 ile 600 g arasında olmalıdır.');
      }
      if (!Number.isFinite(parsedCarbs) || parsedCarbs < 20 || parsedCarbs > 1200) {
        throw new Error('Karbonhidrat hedefi 20 ile 1200 g arasında olmalıdır.');
      }
      if (!Number.isFinite(parsedFat) || parsedFat < 15 || parsedFat > 400) {
        throw new Error('Yağ hedefi 15 ile 400 g arasında olmalıdır.');
      }

      await apiRequest('/users/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          age: parsedAge,
          gender,
          heightCm: parsedHeight,
          currentWeightKg: parsedWeight,
          activityLevel,
        }),
      });

      await apiRequest('/users/goals', {
        method: 'PATCH',
        body: JSON.stringify({
          dailyCalories: parsedCalories,
          proteinG: parsedProtein,
          carbsG: parsedCarbs,
          fatG: parsedFat,
          targetWeightKg: targetWeightKg.trim() ? Number(targetWeightKg) : null,
          dailyWaterMl: parsedWater,
        }),
      });

      // Log initial weight if user didn't have one yet so Progress charts start with a baseline
      if (user.profile?.currentWeightKg === null || user.profile?.currentWeightKg === undefined) {
        try {
          await apiRequest('/progress/weight', {
            method: 'POST',
            body: JSON.stringify({
              weightKg: parsedWeight,
              note: 'Başlangıç kilosu',
            }),
          });
        } catch {
          // Non-critical if weight history fails
        }
      }
    },
    onSuccess: async () => {
      setOnboardingDismissed(user.id, true);
      await refreshUser();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['user-profile'] }),
        queryClient.invalidateQueries({ queryKey: ['progress'] }),
      ]);
      setError(null);
      setStep(4);
    },
    onError: (err: Error) => {
      setError(err instanceof ApiError ? err.message : err.message || 'Bilgiler kaydedilemedi.');
    },
  });

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-wizard-title"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F9F6E] to-[#0D9488] text-white shadow-sm">
              <Leaf className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="onboarding-wizard-title"
                className="text-base font-bold text-[var(--color-text-primary)]"
              >
                CalSay Hızlı Kurulum
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">Adım {step} / 4</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)]"
            aria-label="Kurulumu kapat"
            title="Şimdilik atla"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="grid grid-cols-4 gap-1.5 bg-[var(--color-surface-muted)]/60 px-6 py-2.5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx <= step ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]'
              }`}
            />
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error ? (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-primary-text)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Hoş geldin, {firstName}!
                </div>
                <h3 className="mt-1 text-lg font-bold text-[var(--color-text-primary)]">
                  Seni biraz tanıyalım
                </h3>
                <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
                  Günlük kalori ve makro hedeflerini bilimsel Mifflin-St Jeor formülüyle sana özel
                  hesaplayabilmemiz için temel ölçülerini gir.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--color-text-primary)]">
                  Cinsiyet
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {GENDER_OPTIONS.map((opt) => {
                    const selected = gender === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setGender(opt.value)}
                        className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all ${
                          selected
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] shadow-xs'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
                        }`}
                      >
                        {selected ? <Check className="h-3.5 w-3.5" /> : null}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Yaş"
                  type="number"
                  min={13}
                  max={120}
                  placeholder="Örn. 28"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  required
                />
                <Input
                  label="Boy (cm)"
                  type="number"
                  min={80}
                  max={260}
                  step="0.5"
                  placeholder="Örn. 175"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  required
                />
                <Input
                  label="Mevcut Kilo (kg)"
                  type="number"
                  min={25}
                  max={400}
                  step="0.1"
                  placeholder="Örn. 72"
                  value={currentWeightKg}
                  onChange={(e) => setCurrentWeightKg(e.target.value)}
                  required
                />
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-[var(--color-text-primary)]">
                  Aktivite düzeyin ve hedefin
                </h3>
                <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
                  Günlük harcadığın enerjiyi ve ulaşmak istediğin yönü seç.
                </p>
              </div>

              <div>
                <label className="mb-2 flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-primary)]">
                  <Activity className="h-4 w-4 text-[var(--color-primary)]" />
                  Aktivite Düzeyi
                </label>
                <div className="space-y-2">
                  {ACTIVITY_OPTIONS.map((opt) => {
                    const selected = activityLevel === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setActivityLevel(opt.value)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                          selected
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-muted)]'
                        }`}
                      >
                        <div>
                          <div
                            className={`text-sm font-semibold ${
                              selected
                                ? 'text-[var(--color-primary-text)]'
                                : 'text-[var(--color-text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </div>
                          <div className="text-xs text-[var(--color-text-secondary)]">{opt.desc}</div>
                        </div>
                        {selected ? (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-primary)] text-white">
                            <Check className="h-3 w-3" />
                          </div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-primary)]">
                  <Target className="h-4 w-4 text-[var(--color-primary)]" />
                  Hedefin Ne?
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {GOAL_OPTIONS.map((opt) => {
                    const selected = goalDirection === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setGoalDirection(opt.value)}
                        className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                          selected
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-muted)]'
                        }`}
                      >
                        <div>
                          <div
                            className={`text-sm font-semibold ${
                              selected
                                ? 'text-[var(--color-primary-text)]'
                                : 'text-[var(--color-text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                            {opt.desc}
                          </p>
                        </div>
                        <span className="mt-2 inline-block self-start rounded-md bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                          {opt.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1">
                <Input
                  label="Hedef Kilo (kg) — İsteğe bağlı"
                  type="number"
                  min={30}
                  max={400}
                  step="0.1"
                  placeholder={
                    currentWeightKg ? `Mevcut: ${currentWeightKg} kg` : 'Örn. 68'
                  }
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {step === 3 && estimate ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg font-bold text-[var(--color-text-primary)]">
                  Kişisel planın hazır!
                </h3>
                <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
                  Ölçülerine göre tahmini bazal metabolizma (BMR) ve günlük enerji ihtiyacın
                  hesaplandı. İstersen hedefleri düzenleyebilirsin.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
                    <Flame className="h-3.5 w-3.5 text-amber-500" />
                    Tahmini BMR
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-[var(--color-text-primary)]">
                    {estimate.bmr} <span className="text-xs font-normal">kcal/gün</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
                    <Scale className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                    Günlük İhtiyaç (TDEE)
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-[var(--color-text-primary)]">
                    {estimate.tdee} <span className="text-xs font-normal">kcal/gün</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--color-border)] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Günlük Hedeflerin
                  </span>
                  <button
                    type="button"
                    onClick={() => applyCalculatedTargets(goalDirection)}
                    className="cursor-pointer text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    Önerilene sıfırla
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Input
                    label="Kalori (kcal)"
                    type="number"
                    min={estimate.minSafeCalories}
                    max={10000}
                    value={dailyCalories}
                    onChange={(e) => setDailyCalories(e.target.value)}
                  />
                  <Input
                    label="Protein (g)"
                    type="number"
                    min={20}
                    max={600}
                    value={proteinG}
                    onChange={(e) => setProteinG(e.target.value)}
                  />
                  <Input
                    label="Karbonhidrat (g)"
                    type="number"
                    min={20}
                    max={1200}
                    value={carbsG}
                    onChange={(e) => setCarbsG(e.target.value)}
                  />
                  <Input
                    label="Yağ (g)"
                    type="number"
                    min={15}
                    max={400}
                    value={fatG}
                    onChange={(e) => setFatG(e.target.value)}
                  />
                  <div className="col-span-2 sm:col-span-2">
                    <Input
                      label="Günlük Su Hedefi (ml)"
                      type="number"
                      min={500}
                      max={10000}
                      step={100}
                      value={dailyWaterMl}
                      onChange={(e) => setDailyWaterMl(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-[var(--color-primary-soft)]/60 px-3 py-2 text-xs text-[var(--color-primary-text)]">
                  <Droplets className="h-4 w-4 shrink-0" />
                  <span>
                    Bu hedefleri daha sonra <strong>Profil &amp; Ayarlar</strong> sayfasından
                    istediğin zaman güncelleyebilirsin.
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <div>
                <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-primary-text)]">
                  <Check className="h-3.5 w-3.5" />
                  Hedeflerin kaydedildi!
                </div>
                <h3 className="mt-1 text-lg font-bold text-[var(--color-text-primary)]">
                  Hangi tuş ne işe yarar?
                </h3>
                <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
                  Uygulamadaki temel butonlara tıklayarak ne yaptıklarını gör, istersen hemen o
                  sayfaya geç.
                </p>
              </div>

              <AppTourContent
                onSelectRoute={(route) => {
                  onClose();
                  navigate(route);
                }}
              />
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4">
          {step === 1 ? (
            <Button type="button" variant="ghost" onClick={handleSkip}>
              Şimdilik Atla
            </Button>
          ) : step === 4 ? (
            <span className="text-xs text-[var(--color-text-secondary)]">
              İstediğin zaman üst menüdeki <strong>?</strong> ikonundan açabilirsin.
            </span>
          ) : (
            <Button type="button" variant="secondary" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
              Geri
            </Button>
          )}

          {step < 3 ? (
            <Button type="button" onClick={handleNext}>
              Devam Et
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : step === 3 ? (
            <Button
              type="button"
              onClick={() => completeMutation.mutate()}
              isLoading={completeMutation.isPending}
            >
              <Check className="h-4 w-4" />
              Kaydet ve Turu Gör
            </Button>
          ) : (
            <Button type="button" onClick={onClose}>
              <Check className="h-4 w-4" />
              Başla
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Droplets,
  Flame,
  HelpCircle,
  LayoutDashboard,
  Moon,
  Plus,
  ScanBarcode,
  Search,
  Sun,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from './ui/Button';

export interface TourItem {
  id: string;
  title: string;
  location: string;
  description: string;
  tip: string;
  route?: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

export const TOUR_ITEMS: TourItem[] = [
  {
    id: 'dashboard',
    title: 'Dashboard (Özet)',
    location: 'Sol Menü / Alt Bar: Özet',
    description:
      'Günün özetini tek ekranda görürsün: kalan kalorin, protein/karbonhidrat/yağ barların, son 7 günlük grafik ve güncel kilon.',
    tip: 'Buradaki hızlı su (+250 ml) ve egzersiz butonlarıyla gününü anında güncelleyebilirsin.',
    route: '/',
    icon: LayoutDashboard,
    accentClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'foods',
    title: 'Besin Ara (+ Butonu)',
    location: 'Sol Menü: Besin Ara · Mobilde ortadaki yeşil +',
    description:
      'Binlerce besin arasında Türkçe karakter duyarsız arama yapar, gramaj veya porsiyon seçip öğününe eklersin.',
    tip: 'Aradığın ürünü bulamazsan kendi özel besinini veya tarifini oluşturabilirsin.',
    route: '/foods',
    icon: Search,
    accentClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  },
  {
    id: 'barcode',
    title: 'Barkod Tara',
    location: 'Sol Menü / Mobil Üst Bar: Barkod ikonu',
    description:
      'Paketli gıdaların barkodunu kamerayla okutarak veya barkod numarasını yazarak besin değerlerini saniyeler içinde getirir.',
    tip: 'Veritabanında olmayan yeni bir barkod çıkarsa ürüne ait değerleri kendin kaydedebilirsin.',
    route: '/barcode',
    icon: ScanBarcode,
    accentClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  },
  {
    id: 'diary',
    title: 'Beslenme Günlüğü',
    location: 'Sol Menü / Alt Bar: Günlük',
    description:
      'Kahvaltı, Öğle, Akşam ve Atıştırmalık öğünlerini ayrıntılı listeler; gramaj düzenleme veya silme yapmanı sağlar.',
    tip: 'Dünkü öğünlerini tek tıkla bugüne kopyalayarak zaman kazanabilirsin.',
    route: '/diary',
    icon: BookOpen,
    accentClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  },
  {
    id: 'progress',
    title: 'İlerlemem',
    location: 'Sol Menü / Alt Bar: İlerleme',
    description:
      'Kilo değişim grafiğini, hedef kiloya kalan farkı ve bel, kalça, göğüs, yağ oranı gibi vücut ölçümlerini takip edersin.',
    tip: 'Düzenli kilo girişi yaptıkça hedefe tahmini ulaşma süren otomatik hesaplanır.',
    route: '/progress',
    icon: TrendingUp,
    accentClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  },
  {
    id: 'reports',
    title: 'Raporlar',
    location: 'Sol Menü: Raporlar',
    description:
      'Seçtiğin tarih aralığındaki günlük/haftalık kalori ve makro ortalamalarını, hedef tutarlılığını gösterir.',
    tip: 'Hangi günlerde hedefe en yakın kaldığını analiz etmek için idealdir.',
    route: '/reports',
    icon: BarChart3,
    accentClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'profile',
    title: 'Profil & Ayarlar',
    location: 'Sol Menü / Alt Bar: Profil',
    description:
      'Yaş, boy, kilo, aktivite düzeyini günceller; BMR/TDEE hesaplayıcısı ve makro/su hedeflerini düzenlersin.',
    tip: 'Kurulum Sihirbazı butonuna basarak hedef planlamanı istediğin zaman baştan yapabilirsin.',
    route: '/profile',
    icon: User,
    accentClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
  },
  {
    id: 'theme',
    title: 'Açık / Koyu Tema',
    location: 'Üst / Sol Menü: Ay & Güneş ikonu',
    description:
      'Tek tıkla göz yormayan koyu mod ile ferah açık mod arasında geçiş yapar; tercihin otomatik hatırlanır.',
    tip: 'Gece kullanımlarında koyu tema pil ve göz konforu sağlar.',
    icon: Moon,
    accentClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  },
];

export function AppTourContent({
  onSelectRoute,
}: {
  onSelectRoute?: (route: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(TOUR_ITEMS[0].id);
  const activeItem = TOUR_ITEMS.find((item) => item.id === selectedId) ?? TOUR_ITEMS[0];
  const ActiveIcon = activeItem.icon;

  return (
    <div className="space-y-4">
      {/* Visual Mini-App Map */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5">
        <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
          <span>Uygulama Tuş Haritası (Birine tıkla)</span>
          <span className="flex items-center gap-1">
            <Sun className="h-3 w-3" /> / <Moon className="h-3 w-3" />
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-4">
          {TOUR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isSelected = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all ${
                  isSelected
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface)] shadow-sm ring-2 ring-[var(--color-primary)]/20'
                    : 'border-transparent bg-[var(--color-surface)]/70 hover:border-[var(--color-border)] hover:bg-[var(--color-surface)]'
                }`}
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    item.id === 'foods'
                      ? 'bg-[var(--color-primary)] text-white'
                      : item.accentClass
                  }`}
                >
                  {item.id === 'foods' ? (
                    <Plus className="h-5 w-5" />
                  ) : (
                    <Icon className="h-4.5 w-4.5" />
                  )}
                </div>
                <span className="line-clamp-1 text-[11px] font-semibold text-[var(--color-text-primary)]">
                  {item.title.split(' (')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Button Detail Card */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${activeItem.accentClass}`}
            >
              <ActiveIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-[var(--color-text-primary)]">
                {activeItem.title}
              </div>
              <div className="text-xs font-medium text-[var(--color-primary)]">
                {activeItem.location}
              </div>
            </div>
          </div>

          {activeItem.route && onSelectRoute ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onSelectRoute(activeItem.route!)}
            >
              Git
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          {activeItem.description}
        </p>

        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[var(--color-primary-soft)]/55 px-3 py-2 text-xs text-[var(--color-primary-text)]">
          <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>İpucu:</strong> {activeItem.tip}
          </span>
        </div>
      </div>

      {/* Quick Dashboard Action Pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-secondary)]">
        <span className="font-medium text-[var(--color-text-primary)]">Dashboard Hızlı Tuşlar:</span>
        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
          <Droplets className="h-3.5 w-3.5 text-sky-500" />
          +Su Ekle
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
          <Flame className="h-3.5 w-3.5 text-orange-500" />
          +Egzersiz Ekle
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1">
          <Plus className="h-3.5 w-3.5 text-[var(--color-primary)]" />
          Öğüne Besin Ekle
        </span>
      </div>
    </div>
  );
}

export function AppTourModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();

  const handleSelectRoute = (route: string) => {
    onClose();
    navigate(route);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-tour-title"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="app-tour-title"
                className="text-base font-bold text-[var(--color-text-primary)]"
              >
                Hangi Tuş Ne İşe Yarar?
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                CalSay hızlı kullanım ve buton rehberi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)]"
            aria-label="Rehberi kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <AppTourContent onSelectRoute={handleSelectRoute} />
        </div>

        <div className="flex justify-end border-t border-[var(--color-border)] px-6 py-4">
          <Button type="button" onClick={onClose}>
            Anladım
          </Button>
        </div>
      </div>
    </div>
  );
}

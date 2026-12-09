import {
  BarChart3,
  BookOpen,
  HelpCircle,
  LayoutDashboard,
  Leaf,
  LogOut,
  Moon,
  Plus,
  ScanBarcode,
  Search,
  Sun,
  TrendingUp,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AppTourModal } from '../components/AppTourModal';
import {
  OnboardingWizard,
  isOnboardingDismissed,
  isProfileIncomplete,
} from '../components/onboarding/OnboardingWizard';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

const desktopNavItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/foods', label: 'Besin Ara', icon: Search },
  { to: '/barcode', label: 'Barkod Tara', icon: ScanBarcode },
  { to: '/diary', label: 'Beslenme Günlüğü', icon: BookOpen },
  { to: '/progress', label: 'İlerlemem', icon: TrendingUp },
  { to: '/reports', label: 'Raporlar', icon: BarChart3 },
  { to: '/profile', label: 'Profil & Ayarlar', icon: User },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setWizardOpen(false);
      return;
    }
    if (isProfileIncomplete(user.profile) && !isOnboardingDismissed(user.id)) {
      setWizardOpen(true);
    }
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-[var(--color-border)] px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-sm">
              <Leaf className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">CalSay</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)]"
              aria-label="Hangi tuş ne işe yarar?"
              title="Hangi tuş ne işe yarar?"
            >
              <HelpCircle className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)]"
              aria-label={theme === 'dark' ? 'Açık tema' : 'Koyu tema'}
              title={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            >
              {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)]'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[var(--color-border)] p-4">
          <div className="mb-3 flex items-center gap-3 px-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-sm font-semibold text-[var(--color-primary-text)]">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs text-[var(--color-text-secondary)]">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-red-500/100/10 hover:text-red-500"
          >
            <LogOut className="h-4 w-4" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-sm">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight">CalSay</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
            aria-label="Hangi tuş ne işe yarar?"
            title="Hangi tuş ne işe yarar?"
          >
            <HelpCircle className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
            aria-label={theme === 'dark' ? 'Açık tema' : 'Koyu tema'}
          >
            {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
          </button>
          <NavLink
            to="/barcode"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
            aria-label="Barkod Tara"
          >
            <ScanBarcode className="h-5 w-5" />
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[var(--color-text-secondary)] hover:bg-red-500/100/10 hover:text-red-500"
            aria-label="Çıkış Yap"
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-24 lg:pb-10 lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet context={{ openOnboardingWizard: () => setWizardOpen(true) }} />
        </div>
      </main>

      {wizardOpen && user ? (
        <OnboardingWizard user={user} onClose={() => setWizardOpen(false)} />
      ) : null}

      {tourOpen ? <AppTourModal onClose={() => setTourOpen(false)} /> : null}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)] pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'
              }`
            }
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>Özet</span>
          </NavLink>

          <NavLink
            to="/diary"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'
              }`
            }
          >
            <BookOpen className="h-5 w-5" />
            <span>Günlük</span>
          </NavLink>

          <div className="flex justify-center">
            <NavLink
              to="/foods"
              aria-label="Besin Ekle"
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-sm hover:bg-[var(--color-primary-hover)]"
            >
              <Plus className="h-6 w-6" />
            </NavLink>
          </div>

          <NavLink
            to="/progress"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'
              }`
            }
          >
            <TrendingUp className="h-5 w-5" />
            <span>İlerleme</span>
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'
              }`
            }
          >
            <User className="h-5 w-5" />
            <span>Profil</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
}

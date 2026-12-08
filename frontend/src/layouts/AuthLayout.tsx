import { Leaf } from 'lucide-react';
import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-bg)] px-4 py-10">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F9F6E] to-[#0D9488] text-white shadow-sm shadow-emerald-600/20">
          <Leaf className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            CalSay
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Kişisel Beslenme ve Kalori Takibi
          </p>
        </div>
      </div>

      <div className="w-full max-w-md">
        <Outlet />
      </div>
    </div>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, ShieldCheck, Sprout } from 'lucide-react';
import LanguageSwitcher from './LanguageSwitcher';
import SyncStatusBadge from './SyncStatusBadge';

export default function Navbar({ user, onLogout }) {
  const { t } = useTranslation();

  const homePath =
    user?.role === 'herder'
      ? '/herder/dashboard'
      : user?.role === 'veterinarian'
      ? '/vet/dashboard'
      : user?.role === 'admin'
      ? '/admin/dashboard'
      : '/';

  const roleLabel = user?.role ? t(`roles.${user.role}`, user.role) : '';

  return (
    <header className="border-b border-stone-200 bg-white/95 backdrop-blur sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link to={homePath} className="flex items-center gap-2 font-bold text-lg text-emerald-800">
            <span className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-xs">
              <Sprout className="w-5 h-5" />
            </span>
            <span>{t('app.name')}</span>
          </Link>
          {roleLabel && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              {roleLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {user && <SyncStatusBadge />}
          <LanguageSwitcher compact />
          {(user?.fullName || user?.name) && (
            <span className="hidden sm:inline text-sm font-medium text-slate-700">
              {user.fullName || user.name}
            </span>
          )}
          {user && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium px-3 py-2 rounded-xl transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t('app.logout')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

import React from 'react';
import { Languages } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../i18n';
import { useAuth } from '../context/AuthContext';

export default function LanguageSwitcher({ compact = false }) {
  const { language, changeLanguage } = useAuth();

  return (
    <div className="inline-flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-2.5 py-1.5 shadow-xs">
      <Languages className="w-4 h-4 text-emerald-700 shrink-0" />
      <select
        aria-label="Select language"
        value={language}
        onChange={(e) => changeLanguage(e.target.value)}
        className={`bg-transparent text-slate-800 font-medium focus:outline-none cursor-pointer ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeLabel}
          </option>
        ))}
      </select>
    </div>
  );
}

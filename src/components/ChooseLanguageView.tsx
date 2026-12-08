import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AppLanguage } from '../types';

interface ChooseLanguageViewProps {
  currentLanguage: AppLanguage;
  onBack: () => void;
  onContinue: (language: AppLanguage) => Promise<void>;
}

const LANGUAGE_OPTIONS: { code: AppLanguage; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ' },
];

export const ChooseLanguageView: React.FC<ChooseLanguageViewProps> = ({
  currentLanguage,
  onBack,
  onContinue,
}) => {
  const [selected, setSelected] = useState<AppLanguage>(currentLanguage || 'en');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelected(currentLanguage || 'en');
  }, [currentLanguage]);

  const handleContinue = async () => {
    setSaving(true);
    try {
      await onContinue(selected);
      onBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 flex flex-col">
      {/* Black Top Header matching Screenshot */}
      <header className="sticky top-0 z-30 bg-[#0B0C10] text-white">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-white"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">Choose Language</h1>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 py-6 flex flex-col justify-between">
        <div className="space-y-3">
          {LANGUAGE_OPTIONS.map((lang) => {
            const isSelected = selected === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setSelected(lang.code)}
                className={`w-full border rounded-xs px-4 py-4 flex items-center justify-between gap-4 text-left transition-colors ${
                  isSelected
                    ? 'border-[#5A8D93] dark:border-teal-500 bg-teal-50/40 dark:bg-teal-950/30'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-5">
                  <span className="w-5 h-5 rounded-full border-2 border-zinc-950 dark:border-white flex items-center justify-center shrink-0">
                    {isSelected && (
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-950 dark:bg-white" />
                    )}
                  </span>
                  <span className="text-[15px] font-medium text-slate-900 dark:text-white">
                    {lang.nativeLabel}
                  </span>
                </div>
                {lang.nativeLabel !== lang.label && (
                  <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                    {lang.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-6 pb-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleContinue}
            className="w-full h-12 rounded-md bg-[#56E698] hover:bg-[#46d687] disabled:opacity-60 text-white font-semibold uppercase tracking-wide text-sm shadow-xs transition-colors"
          >
            {saving ? 'SAVING...' : 'CONTINUE'}
          </button>
        </div>
      </main>
    </div>
  );
};

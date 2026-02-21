import React, { useState } from 'react';
import { i18nService, LanguageType } from '../../services/i18n';

export interface SettingsGeneralProps {
  theme: 'light' | 'dark' | 'system';
  onThemeChange: (theme: 'light' | 'dark' | 'system') => void;
  language: LanguageType;
  onLanguageChange: (language: LanguageType) => void;
  autoLaunch: boolean;
  onAutoLaunchChange: (enabled: boolean) => void;
}

const SettingsGeneral: React.FC<SettingsGeneralProps> = ({
  theme, onThemeChange, language, onLanguageChange, autoLaunch, onAutoLaunchChange,
}) => {
  const [isUpdatingAutoLaunch, setIsUpdatingAutoLaunch] = useState(false);

  const handleAutoLaunchToggle = async () => {
    if (isUpdatingAutoLaunch) return;
    const next = !autoLaunch;
    setIsUpdatingAutoLaunch(true);
    try {
      const result = await window.electron.autoLaunch.set(next);
      if (result.success) onAutoLaunchChange(next);
    } catch (err) {
      console.error('Failed to set auto-launch:', err);
    } finally {
      setIsUpdatingAutoLaunch(false);
    }
  };

  const themeOptions: { value: 'light' | 'dark' | 'system'; label: string }[] = [
    { value: 'light', label: i18nService.t('light') },
    { value: 'dark', label: i18nService.t('dark') },
    { value: 'system', label: i18nService.t('system') },
  ];

  return (
    <div className="space-y-8">
      {/* Language */}
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-content">{i18nService.t('language')}</h4>
        <select
          value={language}
          onChange={(e) => onLanguageChange(e.target.value as LanguageType)}
          className="w-[140px] rounded-lg border border-border bg-surface-inset text-content text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-accent/40"
        >
          <option value="zh">{i18nService.t('chinese')}</option>
          <option value="en">{i18nService.t('english')}</option>
        </select>
      </div>

      {/* Auto-launch */}
      <div>
        <h4 className="text-sm font-medium text-content mb-3">{i18nService.t('autoLaunch')}</h4>
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-sm text-content-secondary">{i18nService.t('autoLaunchDescription')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={autoLaunch}
            onClick={handleAutoLaunchToggle}
            disabled={isUpdatingAutoLaunch}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full ${
              isUpdatingAutoLaunch ? 'opacity-50 cursor-not-allowed' : ''
            } ${autoLaunch ? 'bg-accent' : 'bg-content-tertiary/40'}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${autoLaunch ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </label>
      </div>

      {/* Appearance / Theme */}
      <div>
        <h4 className="text-sm font-medium text-content mb-3">{i18nService.t('appearance')}</h4>
        <div className="grid grid-cols-3 gap-4">
          {themeOptions.map((option) => {
            const isSelected = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onThemeChange(option.value)}
                className={`flex flex-col items-center rounded-xl border-2 p-3 cursor-pointer ${
                  isSelected
                    ? 'border-accent bg-accent-bg'
                    : 'border-border hover:border-accent/50'
                }`}
              >
                <svg viewBox="0 0 120 80" className="w-full h-auto rounded-md mb-2 overflow-hidden" xmlns="http://www.w3.org/2000/svg">
                  {option.value === 'light' && (
                    <>
                      <rect width="120" height="80" fill="#F8F9FB" />
                      <rect x="0" y="0" width="30" height="80" fill="#EBEDF0" />
                      <rect x="36" y="8" width="78" height="64" rx="4" fill="#FFFFFF" />
                      <rect x="42" y="16" width="50" height="4" rx="2" fill="#D5D7DB" />
                      <rect x="42" y="24" width="66" height="3" rx="1.5" fill="#E2E4E7" />
                    </>
                  )}
                  {option.value === 'dark' && (
                    <>
                      <rect width="120" height="80" fill="#0F1117" />
                      <rect x="0" y="0" width="30" height="80" fill="#151820" />
                      <rect x="36" y="8" width="78" height="64" rx="4" fill="#1A1D27" />
                      <rect x="42" y="16" width="50" height="4" rx="2" fill="#3A3F4B" />
                      <rect x="42" y="24" width="66" height="3" rx="1.5" fill="#252930" />
                    </>
                  )}
                  {option.value === 'system' && (
                    <>
                      <defs><clipPath id="sh-l"><rect x="0" y="0" width="60" height="80" /></clipPath><clipPath id="sh-r"><rect x="60" y="0" width="60" height="80" /></clipPath></defs>
                      <g clipPath="url(#sh-l)"><rect width="120" height="80" fill="#F8F9FB" /><rect x="0" y="0" width="30" height="80" fill="#EBEDF0" /><rect x="36" y="8" width="78" height="64" rx="4" fill="#FFFFFF" /></g>
                      <g clipPath="url(#sh-r)"><rect width="120" height="80" fill="#0F1117" /><rect x="0" y="0" width="30" height="80" fill="#151820" /><rect x="36" y="8" width="78" height="64" rx="4" fill="#1A1D27" /></g>
                      <line x1="60" y1="0" x2="60" y2="80" stroke="#888" strokeWidth="0.5" />
                    </>
                  )}
                </svg>
                <span className={`text-xs font-medium ${isSelected ? 'text-accent' : 'text-content'}`}>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SettingsGeneral;

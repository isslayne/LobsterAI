import React, { useState } from 'react';
import { i18nService, LanguageType } from '../../services/i18n';
import HoverSelect from '../shared/HoverSelect';

export interface SettingsGeneralProps {
  theme: 'light' | 'dark' | 'system';
  onThemeChange: (theme: 'light' | 'dark' | 'system') => void;
  themeStyle: 'tahoe' | 'steelblue';
  onThemeStyleChange: (style: 'tahoe' | 'steelblue') => void;
  language: LanguageType;
  onLanguageChange: (language: LanguageType) => void;
  autoLaunch: boolean;
  onAutoLaunchChange: (enabled: boolean) => void;
  useSystemProxy: boolean;
  onUseSystemProxyChange: (enabled: boolean) => void;
  systemPrompt: string;
  onSystemPromptChange: (prompt: string) => void;
  attachmentPath: string;
  onAttachmentPathChange: (path: string) => void;
}

const SettingsGeneral: React.FC<SettingsGeneralProps> = ({
  theme, onThemeChange, themeStyle, onThemeStyleChange, language, onLanguageChange, autoLaunch, onAutoLaunchChange,
  useSystemProxy, onUseSystemProxyChange, systemPrompt, onSystemPromptChange, attachmentPath, onAttachmentPathChange,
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

  const languageOptions = [
    { value: 'zh', label: i18nService.t('chinese') },
    { value: 'en', label: i18nService.t('english') },
  ];

  return (
    <div className="space-y-5">
      {/* 外观 */}
      <div>
        <h4 className="text-sm font-semibold text-content mb-3">{i18nService.t('appearance')}</h4>
        <p className="text-xs text-content-secondary font-medium mb-3">{i18nService.t('themeStyle') || '主题风格'}</p>
        <div className="grid grid-cols-3 gap-4 mb-4">
          {themeOptions.map((option) => {
            const isSelected = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onThemeChange(option.value)}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-xl h-16 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-accent-bg border border-accent'
                    : 'bg-[#282A3E] border border-[#2A2C40] hover:border-accent-border hover:bg-surface-hover'
                }`}
              >
                {option.value === 'light' && (
                  <div className="w-[60px] h-7 rounded" style={{ backgroundColor: '#F0F0F5' }} />
                )}
                {option.value === 'dark' && (
                  <div className="w-[60px] h-7 rounded" style={{ backgroundColor: '#1C1E2C' }} />
                )}
                {option.value === 'system' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                    className={isSelected ? 'text-accent' : 'text-content-tertiary'}>
                    <rect width="20" height="14" x="2" y="3" rx="2" />
                    <path d="M8 21h8" />
                    <path d="M12 17v4" />
                  </svg>
                )}
                <span className={`text-[11px] ${isSelected ? 'text-accent font-medium' : 'text-content-secondary'}`}>
                  {option.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Color Scheme */}
        <p className="text-xs text-content-secondary font-medium mb-3">{i18nService.t('colorScheme')}</p>
        <div className="grid grid-cols-2 gap-4 mb-4">
          {([
            { value: 'tahoe' as const, label: 'Tahoe', color: '#7C6EF6' },
            { value: 'steelblue' as const, label: 'Steel Blue', color: '#6B8AFF' },
          ]).map((option) => {
            const isSelected = themeStyle === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onThemeStyleChange(option.value)}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-xl h-16 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-accent-bg border border-accent'
                    : 'bg-[#282A3E] border border-[#2A2C40] hover:border-accent-border hover:bg-surface-hover'
                }`}
              >
                <div className="w-[60px] h-7 rounded" style={{ backgroundColor: option.color }} />
                <span className={`text-[11px] ${isSelected ? 'text-accent font-medium' : 'text-content-secondary'}`}>
                  {option.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Language */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-content">{i18nService.t('displayLanguage') || '显示语言'}</span>
          <HoverSelect
            value={language}
            onChange={(v) => onLanguageChange(v as LanguageType)}
            options={languageOptions}
            className="w-[140px]"
          />
        </div>
      </div>

      <div className="border-t border-border" />

      {/* 系统 */}
      <div>
        <h4 className="text-sm font-semibold text-content mb-3">{i18nService.t('systemSection') || '系统'}</h4>
        <div className="flex items-center justify-between">
          <div>
            <span className="block text-sm text-content">{i18nService.t('autoLaunch')}</span>
            <span className="block text-xs text-content-secondary mt-0.5">{i18nService.t('autoLaunchDescription')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoLaunch}
            onClick={handleAutoLaunchToggle}
            disabled={isUpdatingAutoLaunch}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              isUpdatingAutoLaunch ? 'opacity-50 cursor-not-allowed' : ''
            } ${autoLaunch ? 'bg-accent' : 'bg-border'}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full transition-transform ${autoLaunch ? 'bg-white translate-x-[18px]' : 'bg-content-secondary translate-x-0.5'}`} />
          </button>
        </div>
        <div className="flex items-center justify-between mt-3">
          <div>
            <span className="block text-sm text-content">{i18nService.t('useSystemProxy')}</span>
            <span className="block text-xs text-content-secondary mt-0.5">{i18nService.t('useSystemProxyDescription')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={useSystemProxy}
            onClick={() => onUseSystemProxyChange(!useSystemProxy)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              useSystemProxy ? 'bg-accent' : 'bg-border'
            }`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full transition-transform ${useSystemProxy ? 'bg-white translate-x-[18px]' : 'bg-content-secondary translate-x-0.5'}`} />
          </button>
        </div>
      </div>

      <div className="border-t border-border" />

      {/* Cowork 设置 */}
      <div>
        <h4 className="text-sm font-semibold text-content mb-3">{i18nService.t('coworkSettings') || 'Cowork 设置'}</h4>
        <div>
          <label className="block text-xs font-medium text-content-secondary mb-1.5">
            {i18nService.t('systemPrompt')}
          </label>
          <textarea
            value={systemPrompt}
            onChange={(e) => onSystemPromptChange(e.target.value)}
            placeholder={i18nService.t('systemPromptPlaceholder')}
            className="min-h-[80px] w-full rounded-lg border border-border bg-surface-inset px-3 py-2 text-xs text-content focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent resize-y"
          />
          <p className="mt-1 text-xs text-content-tertiary">
            {i18nService.t('systemPromptHint')}
          </p>
        </div>

        <div className="mt-4">
          <label className="block text-xs font-medium text-content-secondary mb-1.5">
            附件保存路径
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={attachmentPath}
              placeholder="默认（自动跟随工作目录）"
              className="flex-1 rounded-lg border border-border bg-surface-inset px-3 py-2 text-xs text-content truncate"
            />
            <button
              type="button"
              onClick={async () => {
                const result = await window.electron.dialog.selectDirectory();
                if (result.success && result.path) onAttachmentPathChange(result.path);
              }}
              className="shrink-0 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-content hover:bg-surface-hover"
            >
              浏览
            </button>
            {attachmentPath && (
              <button
                type="button"
                onClick={() => onAttachmentPathChange('')}
                className="shrink-0 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-content-secondary hover:bg-surface-hover"
              >
                清除
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-content-tertiary">
            设置后图片等附件将保存到此目录，留空则自动保存到工作目录下
          </p>
        </div>
      </div>
    </div>
  );
};

export default SettingsGeneral;

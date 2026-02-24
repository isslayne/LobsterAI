import React, { useState, useCallback, useRef } from 'react';
import { i18nService } from '../../services/i18n';

export interface SettingsShortcutsProps {
  shortcuts: Record<string, string>;
  onShortcutChange: (key: string, value: string) => void;
}

const SHORTCUT_ITEMS: { key: string; labelKey: string }[] = [
  { key: 'newChat', labelKey: 'shortcutNewChat' },
  { key: 'search', labelKey: 'shortcutSearch' },
  { key: 'settings', labelKey: 'shortcutSettings' },
];

const ShortcutInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => {
  const [isRecording, setIsRecording] = useState(false);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isRecording) return;
    event.preventDefault();
    event.stopPropagation();

    const parts: string[] = [];
    if (event.ctrlKey || event.metaKey) parts.push(event.metaKey ? 'Cmd' : 'Ctrl');
    if (event.altKey) parts.push('Alt');
    if (event.shiftKey) parts.push('Shift');

    const key = event.key;
    if (!['Control', 'Meta', 'Alt', 'Shift'].includes(key)) {
      parts.push(key.length === 1 ? key.toUpperCase() : key);
      onChange(parts.join('+'));
      setIsRecording(false);
    }
  }, [isRecording, onChange]);

  const startRecording = () => {
    setIsRecording(true);
    hiddenInputRef.current?.focus();
  };

  const keyParts = value ? value.split('+') : [];

  return (
    <div className="flex items-center gap-1.5">
      <input
        ref={hiddenInputRef}
        className="sr-only"
        readOnly
        data-shortcut-input="true"
        onKeyDown={handleKeyDown}
        onBlur={() => setIsRecording(false)}
      />
      {isRecording ? (
        <span className="text-xs text-content-secondary">{i18nService.t('pressShortcut')}</span>
      ) : (
        <div className="flex items-center gap-1">
          {keyParts.length > 0 ? keyParts.map((part, i) => (
            <span
              key={i}
              className="inline-flex items-center justify-center h-6 px-2 rounded-md border border-[#3A3C50] bg-[#1C1E2C] text-xs text-content font-mono"
            >
              {part}
            </span>
          )) : (
            <span className="text-xs text-content-tertiary">—</span>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={startRecording}
        className="w-7 h-7 flex items-center justify-center rounded-lg text-content-secondary hover:text-content hover:bg-surface-hover transition-colors"
        title={i18nService.t('edit') || 'Edit'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
          <path d="m15 5 4 4" />
        </svg>
      </button>
    </div>
  );
};

const SettingsShortcuts: React.FC<SettingsShortcutsProps> = ({ shortcuts, onShortcutChange }) => {
  return (
    <div className="space-y-0">
      <h2 className="text-[14px] font-semibold text-[#EAEAF0] tracking-[0.5px] mb-1">
        {i18nService.t('shortcuts') || '快捷键'}
      </h2>
      <p className="text-xs text-content-secondary mb-4">
        {i18nService.t('shortcutsDesc') || '自定义应用快捷键绑定'}
      </p>
      {SHORTCUT_ITEMS.map((item, index) => (
        <React.Fragment key={item.key}>
          {index > 0 && <div className="border-t border-border" />}
          <div className="flex items-center justify-between py-3">
            <span className="text-sm text-content">{i18nService.t(item.labelKey) || item.key}</span>
            <ShortcutInput
              value={shortcuts[item.key] || ''}
              onChange={(value) => onShortcutChange(item.key, value)}
            />
          </div>
        </React.Fragment>
      ))}
    </div>
  );
};

export default SettingsShortcuts;

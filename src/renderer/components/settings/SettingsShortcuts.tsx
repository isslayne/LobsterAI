import React, { useState, useCallback } from 'react';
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

  return (
    <input
      type="text"
      value={isRecording ? i18nService.t('pressShortcut') || '按下快捷键...' : value}
      readOnly
      data-shortcut-input="true"
      onFocus={() => setIsRecording(true)}
      onBlur={() => setIsRecording(false)}
      onKeyDown={handleKeyDown}
      className={`w-[200px] text-center rounded-lg border px-3 py-1.5 text-xs font-mono cursor-pointer focus:outline-none ${
        isRecording
          ? 'border-accent bg-accent-bg text-accent ring-1 ring-accent/40'
          : 'border-border bg-surface-inset text-content hover:border-accent/50'
      }`}
    />
  );
};

const SettingsShortcuts: React.FC<SettingsShortcutsProps> = ({ shortcuts, onShortcutChange }) => {
  return (
    <div className="space-y-4">
      {SHORTCUT_ITEMS.map((item) => (
        <div key={item.key} className="flex items-center justify-between">
          <span className="text-sm text-content">{i18nService.t(item.labelKey) || item.key}</span>
          <ShortcutInput
            value={shortcuts[item.key] || ''}
            onChange={(value) => onShortcutChange(item.key, value)}
          />
        </div>
      ))}
    </div>
  );
};

export default SettingsShortcuts;

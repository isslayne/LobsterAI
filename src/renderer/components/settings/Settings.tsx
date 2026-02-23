import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { configService } from '../../services/config';
import { apiService } from '../../services/api';
import { themeService } from '../../services/theme';
import { i18nService, LanguageType } from '../../services/i18n';
import { coworkService } from '../../services/cowork';
import { imService } from '../../services/im';
import { setAvailableModels } from '../../store/slices/modelSlice';
import { type AppConfig, defaultConfig } from '../../config';
import SettingsGeneral from './SettingsGeneral';
import SettingsModel from './SettingsModel';
import SettingsIM from './SettingsIM';
import SettingsEmail from './SettingsEmail';
import SettingsCoworkMemory from './SettingsCoworkMemory';
import SettingsCoworkSandbox from './SettingsCoworkSandbox';
import SettingsShortcuts from './SettingsShortcuts';

type TabKey = 'general' | 'model' | 'im' | 'email' | 'coworkMemory' | 'coworkSandbox' | 'shortcuts' | 'about';

export interface SettingsOpenOptions {
  initialTab?: string;
  notice?: string;
}

export interface SettingsProps extends SettingsOpenOptions {
  onClose: () => void;
}

type ProvidersConfig = NonNullable<AppConfig['providers']>;

const TAB_ITEMS: { key: TabKey; labelKey: string; icon: React.ReactNode }[] = [
  {
    key: 'general',
    labelKey: 'general',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /></svg>,
  },
  {
    key: 'model',
    labelKey: 'model',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></svg>,
  },
  {
    key: 'im',
    labelKey: 'imBot',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  },
  {
    key: 'email',
    labelKey: 'emailTab',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2" /><polyline points="22,7 12,13 2,7" /></svg>,
  },
  {
    key: 'coworkMemory',
    labelKey: 'coworkMemoryTitle',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a7 7 0 0 1 7 7c0 2.38-1.19 4.47-3 5.74V17a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-2.26C6.19 13.47 5 11.38 5 9a7 7 0 0 1 7-7z" /><line x1="10" y1="22" x2="14" y2="22" /><line x1="9" y1="17" x2="15" y2="17" /></svg>,
  },
  {
    key: 'coworkSandbox',
    labelKey: 'coworkSandbox',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /></svg>,
  },
  {
    key: 'shortcuts',
    labelKey: 'shortcuts',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 8h.001" /><path d="M10 8h.001" /><path d="M14 8h.001" /><path d="M18 8h.001" /><path d="M8 12h.001" /><path d="M12 12h.001" /><path d="M16 12h.001" /><path d="M7 16h10" /></svg>,
  },
  {
    key: 'about',
    labelKey: 'about',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>,
  },
];

const Settings: React.FC<SettingsProps> = ({ onClose, initialTab, notice }) => {
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState<TabKey>((initialTab as TabKey) ?? 'general');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [language, setLanguage] = useState<LanguageType>('zh');
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(notice ?? null);
  const [shortcuts, setShortcuts] = useState({ newChat: 'Ctrl+N', search: 'Ctrl+F', settings: 'Ctrl+,' });
  const [providers, setProviders] = useState<ProvidersConfig>(() => (defaultConfig.providers ?? {}) as ProvidersConfig);
  const [activeProvider, setActiveProvider] = useState<string>(() => {
    const p = (defaultConfig.providers ?? {}) as ProvidersConfig;
    const first = Object.entries(p).find(([, c]) => c.enabled);
    return first ? first[0] : 'openai';
  });
  const initialThemeRef = useRef(themeService.getTheme());
  const initialLanguageRef = useRef(i18nService.getLanguage());
  const didSaveRef = useRef(false);
  const coworkConfig = useSelector((state: RootState) => state.cowork.config);
  const [coworkExecutionMode, setCoworkExecutionMode] = useState(coworkConfig.executionMode || 'local');
  const [coworkMemoryEnabled, setCoworkMemoryEnabled] = useState(coworkConfig.memoryEnabled ?? true);
  const [coworkMemoryLlmJudgeEnabled, setCoworkMemoryLlmJudgeEnabled] = useState(coworkConfig.memoryLlmJudgeEnabled ?? false);
  const imConfig = useSelector((state: RootState) => state.im.config);

  useEffect(() => {
    try {
      const config = configService.getConfig();
      initialThemeRef.current = config.theme;
      initialLanguageRef.current = config.language;
      setTheme(config.theme);
      setLanguage(config.language);
      if (config.shortcuts) setShortcuts(prev => ({ ...prev, ...config.shortcuts }));

      window.electron.autoLaunch.get().then(({ enabled }) => setAutoLaunch(enabled)).catch(() => {});

      const defaults = (defaultConfig.providers ?? {}) as ProvidersConfig;
      if (config.providers) {
        const merged = { ...defaults } as ProvidersConfig;
        Object.entries(config.providers).forEach(([key, val]) => {
          merged[key] = { ...(merged[key] || {}), ...val } as ProvidersConfig[string];
        });
        setProviders(merged);
        const firstEnabled = Object.entries(merged).find(([, c]) => c.enabled);
        if (firstEnabled) setActiveProvider(firstEnabled[0]);
      } else {
        setProviders(defaults);
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
  }, []);

  useEffect(() => {
    setCoworkExecutionMode(coworkConfig.executionMode || 'local');
    setCoworkMemoryEnabled(coworkConfig.memoryEnabled ?? true);
    setCoworkMemoryLlmJudgeEnabled(coworkConfig.memoryLlmJudgeEnabled ?? false);
  }, [coworkConfig]);

  useEffect(() => {
    return () => {
      if (!didSaveRef.current) {
        themeService.setTheme(initialThemeRef.current);
        i18nService.setLanguage(initialLanguageRef.current, { persist: false });
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const firstEnabled = Object.entries(providers).find(([, c]) => c.enabled);
      const primary = firstEnabled ? firstEnabled[1] : providers[activeProvider];
      await configService.updateConfig({ api: { key: primary?.apiKey || '', baseUrl: primary?.baseUrl || '' }, providers, theme, language, shortcuts });
      themeService.setTheme(theme);
      i18nService.setLanguage(language, { persist: false });
      if (primary) apiService.setConfig({ apiKey: primary.apiKey, baseUrl: primary.baseUrl });

      const allModels: { id: string; name: string; provider?: string; supportsImage?: boolean }[] = [];
      Object.entries(providers).forEach(([name, config]) => {
        if (config.enabled && config.models) {
          config.models.forEach(model => {
            allModels.push({ id: model.id, name: model.name, provider: name.charAt(0).toUpperCase() + name.slice(1), supportsImage: model.supportsImage ?? false });
          });
        }
      });
      dispatch(setAvailableModels(allModels));

      await coworkService.updateConfig({ executionMode: coworkExecutionMode, memoryEnabled: coworkMemoryEnabled, memoryLlmJudgeEnabled: coworkMemoryLlmJudgeEnabled });
      await imService.updateConfig(imConfig);

      didSaveRef.current = true;
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const activeTabLabel = TAB_ITEMS.find(t => t.key === activeTab)?.labelKey ?? '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="flex w-[900px] h-[80vh] rounded-2xl border border-border shadow-modal overflow-hidden animate-modal-in" onClick={(e) => e.stopPropagation()}>
        {/* Left sidebar */}
        <div className="w-[220px] shrink-0 flex flex-col bg-surface-muted border-r border-border rounded-l-2xl overflow-y-auto">
          <div className="px-5 pt-5 pb-3">
            <h2 className="text-lg font-semibold text-content">{i18nService.t('settings')}</h2>
          </div>
          <nav className="flex flex-col gap-0.5 px-3 pb-4">
            {TAB_ITEMS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-left ${
                  activeTab === tab.key
                    ? 'bg-accent-bg text-accent'
                    : 'text-content-secondary hover:text-content hover:bg-surface-hover'
                }`}
              >
                {tab.icon}
                <span>{i18nService.t(tab.labelKey)}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Right content */}
        <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden bg-base rounded-r-2xl">
          <div className="flex justify-between items-center px-6 pt-5 pb-3 shrink-0">
            <h3 className="text-lg font-semibold text-content">{i18nService.t(activeTabLabel)}</h3>
            <button type="button" onClick={onClose} className="text-content-secondary hover:text-content p-1.5 hover:bg-surface-hover rounded-lg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>

          {(noticeMessage || error) && (
            <div className="px-6">
              <div className="rounded-lg bg-danger-bg border border-[rgba(240,96,96,0.3)] px-4 py-3 text-sm text-danger flex items-center justify-between">
                <span>{noticeMessage || error}</span>
                <button type="button" onClick={() => { setNoticeMessage(null); setError(null); }} className="ml-2 text-danger hover:text-danger">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="px-6 py-4 flex-1 overflow-y-auto">
              {activeTab === 'general' && (
                <SettingsGeneral
                  theme={theme}
                  onThemeChange={(t) => { setTheme(t); themeService.setTheme(t); }}
                  language={language}
                  onLanguageChange={(l) => { setLanguage(l); i18nService.setLanguage(l, { persist: false }); }}
                  autoLaunch={autoLaunch}
                  onAutoLaunchChange={setAutoLaunch}
                />
              )}
              {activeTab === 'model' && (
                <SettingsModel
                  providers={providers}
                  onProvidersChange={setProviders}
                  activeProvider={activeProvider}
                  onActiveProviderChange={setActiveProvider}
                  error={error}
                  onError={setError}
                  onNotice={setNoticeMessage}
                />
              )}
              {activeTab === 'im' && <SettingsIM />}
              {activeTab === 'email' && <SettingsEmail />}
              {activeTab === 'coworkMemory' && (
                <SettingsCoworkMemory
                  memoryEnabled={coworkMemoryEnabled}
                  onMemoryEnabledChange={setCoworkMemoryEnabled}
                  memoryLlmJudgeEnabled={coworkMemoryLlmJudgeEnabled}
                  onMemoryLlmJudgeEnabledChange={setCoworkMemoryLlmJudgeEnabled}
                />
              )}
              {activeTab === 'coworkSandbox' && (
                <SettingsCoworkSandbox
                  executionMode={coworkExecutionMode}
                  onExecutionModeChange={setCoworkExecutionMode}
                />
              )}
              {activeTab === 'shortcuts' && (
                <SettingsShortcuts
                  shortcuts={shortcuts}
                  onShortcutChange={(key, value) => setShortcuts(prev => ({ ...prev, [key]: value }))}
                />
              )}
              {activeTab === 'about' && (
                <div className="space-y-4">
                  <div className="text-sm text-content-secondary">
                    <p className="font-medium text-content mb-2">LobsterAI</p>
                    <p>{i18nService.t('aboutDescription') || '7x24 小时帮你干活的全场景个人助理 Agent'}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 p-4 border-t border-border bg-base shrink-0">
              <button type="button" onClick={onClose} className="px-4 py-2 text-content text-sm font-medium rounded-xl border border-border hover:bg-surface-hover active:scale-[0.98]">
                {i18nService.t('cancel')}
              </button>
              <button type="submit" disabled={isSaving} className="px-4 py-2 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-xl disabled:opacity-50 active:scale-[0.98]">
                {isSaving ? i18nService.t('saving') : i18nService.t('save')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Settings;

import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { configService } from '../../services/config';
import { apiService } from '../../services/api';
import { themeService } from '../../services/theme';
import { i18nService, LanguageType } from '../../services/i18n';
import { coworkService } from '../../services/cowork';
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
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" /><path d="M20 2v4" /><path d="M22 4h-4" /><circle cx="4" cy="20" r="2" /></svg>,
  },
  {
    key: 'im',
    labelKey: 'imBot',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8V4H8" /><rect width="16" height="12" x="4" y="8" rx="2" /><path d="M2 14h2" /><path d="M20 14h2" /><path d="M15 13v2" /><path d="M9 13v2" /></svg>,
  },
  {
    key: 'email',
    labelKey: 'emailTab',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2" /><polyline points="22,7 12,13 2,7" /></svg>,
  },
  {
    key: 'coworkMemory',
    labelKey: 'coworkMemoryTitle',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 18V5" /><path d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4" /><path d="M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5" /><path d="M17.997 5.125a4 4 0 0 1 2.526 5.77" /><path d="M18 18a4 4 0 0 0 2-7.464" /><path d="M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517" /><path d="M6 18a4 4 0 0 1-2-7.464" /><path d="M6.003 5.125a4 4 0 0 0-2.526 5.77" /></svg>,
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
  const [themeStyle, setThemeStyle] = useState<'tahoe' | 'steelblue'>('tahoe');
  const [language, setLanguage] = useState<LanguageType>('zh');
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [useSystemProxy, setUseSystemProxy] = useState(false);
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
  const initialThemeStyleRef = useRef(themeService.getStyle());
  const initialLanguageRef = useRef(i18nService.getLanguage());
  const didSaveRef = useRef(false);
  const coworkConfig = useSelector((state: RootState) => state.cowork.config);
  const [coworkExecutionMode, setCoworkExecutionMode] = useState(coworkConfig.executionMode || 'local');
  const [coworkMemoryEnabled, setCoworkMemoryEnabled] = useState(coworkConfig.memoryEnabled ?? true);
  const [coworkMemoryLlmJudgeEnabled, setCoworkMemoryLlmJudgeEnabled] = useState(coworkConfig.memoryLlmJudgeEnabled ?? false);
  const [coworkSystemPrompt, setCoworkSystemPrompt] = useState(coworkConfig.systemPrompt || '');
  const [coworkAttachmentPath, setCoworkAttachmentPath] = useState(coworkConfig.attachmentPath || '');
  const [isExiting, setIsExiting] = useState(false);
  const [isExportingLogs, setIsExportingLogs] = useState(false);


  useEffect(() => {
    try {
      const config = configService.getConfig();
      initialThemeRef.current = config.theme;
      initialThemeStyleRef.current = config.themeStyle || 'tahoe';
      initialLanguageRef.current = config.language;
      setTheme(config.theme);
      setThemeStyle(config.themeStyle || 'tahoe');
      setLanguage(config.language);
      setUseSystemProxy(config.useSystemProxy ?? false);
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
    setCoworkSystemPrompt(coworkConfig.systemPrompt || '');
    setCoworkAttachmentPath(coworkConfig.attachmentPath || '');
  }, [coworkConfig]);

  useEffect(() => {
    return () => {
      if (!didSaveRef.current) {
        themeService.setTheme(initialThemeRef.current);
        themeService.setStyle(initialThemeStyleRef.current);
        i18nService.setLanguage(initialLanguageRef.current, { persist: false });
      }
    };
  }, []);

  const saveSettings = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const firstEnabled = Object.entries(providers).find(([, c]) => c.enabled);
      const primary = firstEnabled ? firstEnabled[1] : providers[activeProvider];
      await configService.updateConfig({ api: { key: primary?.apiKey || '', baseUrl: primary?.baseUrl || '' }, providers, theme, themeStyle, language, useSystemProxy, shortcuts });
      themeService.setTheme(theme);
      themeService.setStyle(themeStyle);
      i18nService.setLanguage(language, { persist: false });
      if (primary) apiService.setConfig({ apiKey: primary.apiKey, baseUrl: primary.baseUrl });

      const allModels: { id: string; name: string; provider?: string; providerKey?: string; supportsImage?: boolean }[] = [];
      Object.entries(providers).forEach(([name, config]) => {
        if (config.enabled && config.models) {
          config.models.forEach(model => {
            allModels.push({ id: model.id, name: model.name, provider: name.charAt(0).toUpperCase() + name.slice(1), providerKey: name, supportsImage: model.supportsImage ?? false });
          });
        }
      });
      dispatch(setAvailableModels(allModels));

      await coworkService.updateConfig({ executionMode: coworkExecutionMode, memoryEnabled: coworkMemoryEnabled, memoryLlmJudgeEnabled: coworkMemoryLlmJudgeEnabled, systemPrompt: coworkSystemPrompt, attachmentPath: coworkAttachmentPath });

      didSaveRef.current = true;
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await saveSettings();
  };

  // @ts-expect-error reserved for future use
  const activeTabLabel = TAB_ITEMS.find(t => t.key === activeTab)?.labelKey ?? '';

  const handleExportLogs = async () => {
    setIsExportingLogs(true);
    try {
      const result = await window.electron.log.exportZip();
      if (result.canceled) {
        // user cancelled dialog
      } else if (!result.success) {
        setError(i18nService.t('aboutExportLogsFailed'));
      } else if (result.missingEntries && result.missingEntries.length > 0) {
        setNoticeMessage(i18nService.t('aboutExportLogsPartial'));
      } else {
        setNoticeMessage(i18nService.t('aboutExportLogsSuccess'));
      }
    } catch {
      setError(i18nService.t('aboutExportLogsFailed'));
    } finally {
      setIsExportingLogs(false);
    }
  };

  const handleClose = () => {
    if (isExiting) return;
    setIsExiting(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={handleClose}>
      <div
        className={`relative flex w-[900px] h-[80vh] rounded-2xl border border-border shadow-modal overflow-hidden bg-surface ${isExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={() => { if (isExiting) onClose(); }}
      >
        {/* Absolute close button */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-2 right-2 z-10 w-7 h-7 rounded-[14px] bg-[#282A3E] flex items-center justify-center text-[#5C5E76] hover:text-content transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        </button>
        {/* Left sidebar */}
        <div className="w-[220px] shrink-0 flex flex-col bg-sidebar border-r border-border rounded-l-2xl overflow-y-auto">
          <div className="px-5 pt-5 pb-3">
            <h2 className="text-lg font-semibold text-content">{i18nService.t('settings')}</h2>
          </div>
          <nav className="flex flex-col gap-0.5 px-3 pb-4">
            {TAB_ITEMS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center h-[38px] gap-[10px] px-3 rounded-lg text-sm text-left ${
                  activeTab === tab.key
                    ? 'bg-accent-bg text-accent font-medium'
                    : 'text-content-secondary hover:bg-surface-hover'
                }`}
              >
                {tab.icon}
                <span>{i18nService.t(tab.labelKey)}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Right content */}
        <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden rounded-r-2xl">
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
            <div className={activeTab === 'model' || activeTab === 'im' ? 'flex-1 overflow-hidden' : 'px-6 py-4 flex-1 overflow-y-auto'}>
              {activeTab === 'general' && (
                <SettingsGeneral
                  theme={theme}
                  onThemeChange={(t) => { setTheme(t); themeService.setTheme(t); }}
                  themeStyle={themeStyle}
                  onThemeStyleChange={(s) => { setThemeStyle(s); themeService.setStyle(s); }}
                  language={language}
                  onLanguageChange={(l) => { setLanguage(l); i18nService.setLanguage(l, { persist: false }); }}
                  autoLaunch={autoLaunch}
                  onAutoLaunchChange={setAutoLaunch}
                  useSystemProxy={useSystemProxy}
                  onUseSystemProxyChange={setUseSystemProxy}
                  systemPrompt={coworkSystemPrompt}
                  onSystemPromptChange={setCoworkSystemPrompt}
                  attachmentPath={coworkAttachmentPath}
                  onAttachmentPathChange={setCoworkAttachmentPath}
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
                  onSave={saveSettings}
                  onCancel={handleClose}
                  isSaving={isSaving}
                />
              )}
              {activeTab === 'im' && <SettingsIM onCancel={handleClose} onSave={handleClose} />}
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
                <div className="space-y-6">
                  {/* App identity */}
                  <div className="flex items-center gap-5">
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(135deg, var(--t-accent) 0%, var(--t-accent-dark) 100%)' }}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                        <path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>
                      </svg>
                    </div>
                    <div>
                      <h2 className="text-[22px] font-bold text-[#EAEAF0] leading-tight">LobsterAI</h2>
                      <p className="text-[13px] text-content-secondary mt-1">{i18nService.t('aboutDescription') || '智能 AI 工作助手'}</p>
                    </div>
                  </div>

                  {/* Info rows */}
                  <div className="border-t border-border pt-4 space-y-3">
                    {[
                      { label: i18nService.t('aboutVersion') || '版本', value: 'v1.0.0' },
                      { label: i18nService.t('aboutEngine') || '驱动引擎', value: 'Claude Agent SDK' },
                      { label: i18nService.t('aboutPlatform') || '平台', value: 'Electron + React' },
                      { label: i18nService.t('aboutRuntime') || '运行环境', value: 'Node.js ≥24' },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex items-center justify-between">
                        <span className="text-sm text-content-tertiary">{label}</span>
                        <span className="text-sm text-content-secondary font-medium">{value}</span>
                      </div>
                    ))}
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => window.electron.shell?.openExternal?.('https://github.com/anthropics/lobsterai')}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-border text-xs text-content-secondary hover:bg-surface-hover transition-colors"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" /></svg>
                      GitHub
                    </button>
                    <button
                      type="button"
                      onClick={() => window.electron.shell?.openExternal?.('https://github.com/anthropics/lobsterai/issues')}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-border text-xs text-content-secondary hover:bg-surface-hover transition-colors"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 20v-9" />
                        <path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z" />
                        <path d="M14.12 3.88 16 2" />
                        <path d="M21 21a4 4 0 0 0-3.81-4" />
                        <path d="M21 5a4 4 0 0 1-3.55 3.97" />
                        <path d="M22 13h-4" />
                        <path d="M3 21a4 4 0 0 1 3.81-4" />
                        <path d="M3 5a4 4 0 0 0 3.55 3.97" />
                        <path d="M6 13H2" />
                        <path d="m8 2 1.88 1.88" />
                        <path d="M9 7.13V6a3 3 0 1 1 6 0v1.13" />
                      </svg>
                      {i18nService.t('aboutFeedback') || '反馈问题'}
                    </button>
                    <button
                      type="button"
                      className="ml-auto inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-accent-border bg-accent-bg text-accent-pale text-xs font-medium transition-colors hover:bg-accent-bg-hover"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-3.5" /></svg>
                      {i18nService.t('aboutCheckUpdate') || '检查更新'}
                    </button>
                  </div>

                  {/* Export Logs */}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleExportLogs}
                      disabled={isExportingLogs}
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-border text-xs text-content-secondary hover:bg-surface-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      {isExportingLogs ? (i18nService.t('aboutExportingLogs') || '导出中...') : (i18nService.t('aboutExportLogs') || '导出日志')}
                    </button>
                  </div>

                  <p className="text-[11px] text-content-tertiary pt-2">© 2025 LobsterAI. All rights reserved.</p>
                </div>
              )}
            </div>

            {activeTab !== 'model' && activeTab !== 'im' && activeTab !== 'about' && (
              <div className="flex justify-end gap-3 p-4 border-t border-border bg-surface shrink-0">
                <button type="button" onClick={handleClose} className="px-5 h-[34px] text-content-secondary text-sm font-medium rounded-lg border border-border hover:bg-surface-hover active:scale-[0.98]">
                  {i18nService.t('cancel')}
                </button>
                <button type="submit" disabled={isSaving} className="px-5 h-[34px] bg-accent-bg border border-accent-border text-accent text-sm font-semibold rounded-lg disabled:opacity-50 active:scale-[0.98] hover:opacity-90">
                  {isSaving ? i18nService.t('saving') : i18nService.t('save')}
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default Settings;

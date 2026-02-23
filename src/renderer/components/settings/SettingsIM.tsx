import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { imService } from '../../services/im';
import {
  setDingTalkConfig, setFeishuConfig, setTelegramConfig, setDiscordConfig,
  setIMSettings, clearError,
} from '../../store/slices/imSlice';
import { i18nService } from '../../services/i18n';
import type { IMPlatform, IMConnectivityTestResult, IMGatewayConfig } from '../../types/im';
import { getVisibleIMPlatforms } from '../../utils/regionFilter';

const platformMeta: Record<IMPlatform, { label: string; logo: string }> = {
  dingtalk: { label: '钉钉', logo: 'dingding.png' },
  feishu: { label: '飞书', logo: 'feishu.png' },
  telegram: { label: 'Telegram', logo: 'telegram.svg' },
  discord: { label: 'Discord', logo: 'discord.svg' },
};

const inputClass = 'w-full rounded-lg border border-border bg-surface-inset text-content text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent transition-colors';
const labelClass = 'block text-xs font-medium text-content-secondary mb-1.5';

const SettingsIM: React.FC = () => {
  const dispatch = useDispatch();
  const { config, status, isLoading } = useSelector((state: RootState) => state.im);
  const [activePlatform, setActivePlatform] = useState<IMPlatform>('dingtalk');
  const [testingPlatform, setTestingPlatform] = useState<IMPlatform | null>(null);
  const [connectivityResults, setConnectivityResults] = useState<Partial<Record<IMPlatform, IMConnectivityTestResult>>>({});
  const [language, setLanguage] = useState<'zh' | 'en'>(i18nService.getLanguage());

  useEffect(() => {
    const unsubscribe = i18nService.subscribe(() => setLanguage(i18nService.getLanguage()));
    return unsubscribe;
  }, []);

  useEffect(() => { void imService.init(); return () => { imService.destroy(); }; }, []);

  const platforms = useMemo<IMPlatform[]>(() => getVisibleIMPlatforms(language) as IMPlatform[], [language]);

  useEffect(() => {
    if (platforms.length > 0 && !platforms.includes(activePlatform)) setActivePlatform(platforms[0]);
  }, [platforms, activePlatform]);

  const handleDingTalkChange = (field: 'clientId' | 'clientSecret' | 'messageType' | 'cardTemplateId' | 'cardTemplateKey', value: string) => {
    dispatch(setDingTalkConfig({ [field]: value }));
  };
  const handleFeishuChange = (field: 'appId' | 'appSecret', value: string) => { dispatch(setFeishuConfig({ [field]: value })); };
  const handleTelegramChange = (field: 'botToken', value: string) => { dispatch(setTelegramConfig({ [field]: value })); };
  const handleDiscordChange = (field: 'botToken' | 'guildId', value: string) => { dispatch(setDiscordConfig({ [field]: value })); };

  const handleSaveConfig = async () => { await imService.updateConfig(config); };

  const handleSelectMediaDir = async () => {
    const result = await window.electron.dialog.selectDirectory();
    if (result.success && result.path) {
      dispatch(setIMSettings({ mediaDir: result.path }));
      await imService.updateConfig({ settings: { ...config.settings, mediaDir: result.path } });
    }
  };

  const canStart = (platform: IMPlatform): boolean => {
    if (platform === 'dingtalk') return !!(config.dingtalk.clientId && config.dingtalk.clientSecret);
    if (platform === 'telegram') return !!config.telegram.botToken;
    if (platform === 'discord') return !!config.discord.botToken;
    return !!(config.feishu.appId && config.feishu.appSecret);
  };

  const isPlatformEnabled = (platform: IMPlatform) => config[platform].enabled;
  const getPlatformConnected = (platform: IMPlatform) => status[platform]?.connected ?? false;
  const getPlatformStarting = (platform: IMPlatform) => platform === 'discord' ? status.discord.starting : false;

  const runConnectivityTest = async (platform: IMPlatform) => {
    setTestingPlatform(platform);
    const result = await imService.testGateway(platform, { [platform]: config[platform] } as Partial<IMGatewayConfig>);
    if (result) setConnectivityResults((prev) => ({ ...prev, [platform]: result }));
    setTestingPlatform(null);
  };

  const toggleGateway = async (platform: IMPlatform) => {
    const isEnabled = config[platform].enabled;
    const newEnabled = !isEnabled;
    const setConfigAction = { dingtalk: setDingTalkConfig, feishu: setFeishuConfig, telegram: setTelegramConfig, discord: setDiscordConfig }[platform];
    dispatch(setConfigAction({ enabled: newEnabled }));
    await imService.updateConfig({ [platform]: { ...config[platform], enabled: newEnabled } });
    if (newEnabled) {
      dispatch(clearError());
      const success = await imService.startGateway(platform);
      if (!success) {
        dispatch(setConfigAction({ enabled: false }));
        await imService.updateConfig({ [platform]: { ...config[platform], enabled: false } });
      }
    } else {
      await imService.stopGateway(platform);
    }
  };

  const handlePlatformToggle = (platform: IMPlatform) => {
    const isEnabled = isPlatformEnabled(platform);
    const canToggle = isEnabled || canStart(platform);
    if (canToggle && !isLoading) { setActivePlatform(platform); toggleGateway(platform); }
  };

  const getLastError = (platform: IMPlatform): string | null => {
    if (platform === 'dingtalk') return status.dingtalk.lastError;
    if (platform === 'feishu') return status.feishu.error;
    if (platform === 'telegram') return status.telegram.lastError;
    if (platform === 'discord') return status.discord.lastError;
    return null;
  };

  return (
    <div className="flex h-full">
      {/* Left: Platform List */}
      <div className="w-[180px] shrink-0 border-r border-border bg-sidebar overflow-y-auto py-4">
        <div className="text-[11px] font-medium text-content-secondary mb-2 px-3 tracking-[0.5px] w-full">{i18nService.t('imBot') || 'IM 机器人'}</div>
        <div className="space-y-0">
        {platforms.map((platform) => {
          const meta = platformMeta[platform];
          const isEnabled = isPlatformEnabled(platform);
          const isConnected = getPlatformConnected(platform) || getPlatformStarting(platform);
          const canToggle = isEnabled || canStart(platform);
          return (
            <div
              key={platform}
              onClick={() => setActivePlatform(platform)}
              className={`flex items-center h-11 px-3 cursor-pointer transition-colors ${
                activePlatform === platform
                  ? 'bg-accent-bg border-y border-accent-border'
                  : 'hover:bg-surface-hover border-y border-transparent'
              }`}
            >
              <div className="flex flex-1 items-center gap-2 min-w-0">
                <img src={meta.logo} alt={meta.label} className="w-5 h-5 object-contain shrink-0" />
                <span className={`text-sm font-medium truncate ${
                  activePlatform === platform ? 'text-accent' : 'text-content-secondary'
                }`}>
                  {i18nService.t(platform) || meta.label}
                </span>
              </div>
              <div
                className={`w-9 h-5 rounded-[10px] flex items-center transition-colors shrink-0 ${
                  isEnabled
                    ? (isConnected ? 'bg-[#22c55e]' : 'bg-warning')
                    : 'bg-content-tertiary/40'
                } ${!canToggle ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                onClick={(e) => { e.stopPropagation(); handlePlatformToggle(platform); }}
              >
                <div className={`w-4 h-4 rounded-full shadow-sm transform transition-transform ${
                  isEnabled ? 'translate-x-[18px] bg-white' : 'translate-x-[2px] bg-[#8E90A6]'
                }`} />
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {/* Right: Platform Config */}
      <div className="flex-1 min-w-0 space-y-4 overflow-y-auto px-7 py-6">
        {/* Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-border">
          <img
            src={platformMeta[activePlatform].logo}
            alt={platformMeta[activePlatform].label}
            className="w-5 h-5 object-contain"
          />
          <h3 className="text-[15px] font-semibold text-content">
            {i18nService.t(activePlatform) || platformMeta[activePlatform].label}
          </h3>
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
            getPlatformConnected(activePlatform)
              ? 'bg-[rgba(34,197,94,0.15)] text-[#22c55e]'
              : getPlatformStarting(activePlatform)
                ? 'bg-[rgba(234,179,8,0.15)] text-warning'
                : 'bg-[rgba(156,163,175,0.15)] text-content-secondary'
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {getPlatformConnected(activePlatform)
              ? (i18nService.t('connected') || '已连接')
              : getPlatformStarting(activePlatform)
                ? (i18nService.t('starting') || '启动中')
                : (i18nService.t('disconnected') || '未连接')}
          </span>
        </div>

        {/* DingTalk */}
        {activePlatform === 'dingtalk' && (
          <div className="space-y-3">
            <div><label className={labelClass}>Client ID (AppKey)</label>
              <input type="text" value={config.dingtalk.clientId} onChange={(e) => handleDingTalkChange('clientId', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="dingxxxxxx" /></div>
            <div><label className={labelClass}>Client Secret (AppSecret)</label>
              <input type="password" value={config.dingtalk.clientSecret} onChange={(e) => handleDingTalkChange('clientSecret', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="..." /></div>
            <div>
              <label className={labelClass}>{i18nService.t('replyMode') || '消息类型'}</label>
              <div className="flex gap-2">
                {([
                  { value: 'markdown', label: 'Markdown 消息' },
                  { value: 'card', label: i18nService.t('aiCard') || 'AI 卡片（打字机效果）' },
                ] as const).map((opt) => (
                  <button key={opt.value} type="button"
                    onClick={() => { handleDingTalkChange('messageType', opt.value); void imService.updateConfig({ dingtalk: { ...config.dingtalk, messageType: opt.value } }); }}
                    className={`flex-1 px-3 py-2 text-xs rounded-lg border transition-colors ${
                      config.dingtalk.messageType === opt.value
                        ? 'border-accent bg-accent-bg text-accent font-medium'
                        : 'border-border text-content-secondary hover:border-accent-border'
                    }`}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {config.dingtalk.messageType === 'card' && (
              <>
                <div><label className={labelClass}>{i18nService.t('cardTemplateId') || '卡片模板 ID'}</label>
                  <input type="text" value={config.dingtalk.cardTemplateId || ''} onChange={(e) => handleDingTalkChange('cardTemplateId', e.target.value)} onBlur={handleSaveConfig} className={inputClass} /></div>
                <div><label className={labelClass}>{i18nService.t('cardTemplateKey') || '卡片模板变量名'}</label>
                  <input type="text" value={config.dingtalk.cardTemplateKey || ''} onChange={(e) => handleDingTalkChange('cardTemplateKey', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="msgContent" /></div>
              </>
            )}
            <div>
              <label className={labelClass}>{i18nService.t('mediaDir') || '媒体目录'}</label>
              <div className="relative">
                <div className="w-full rounded-lg bg-surface-inset border border-border px-3 py-2 text-xs text-content truncate pr-10">
                  {config.settings?.mediaDir || <span className="text-content-tertiary">默认路径 (dingtalk-inbound)</span>}
                </div>
                <button type="button" onClick={handleSelectMediaDir}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-content-tertiary hover:text-content transition-colors">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" /></svg>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Feishu */}
        {activePlatform === 'feishu' && (
          <div className="space-y-3">
            <div><label className={labelClass}>App ID</label>
              <input type="text" value={config.feishu.appId} onChange={(e) => handleFeishuChange('appId', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="cli_xxxxx" /></div>
            <div><label className={labelClass}>App Secret</label>
              <input type="password" value={config.feishu.appSecret} onChange={(e) => handleFeishuChange('appSecret', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="..." /></div>
          </div>
        )}

        {/* Telegram */}
        {activePlatform === 'telegram' && (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Bot Token</label>
              <input type="password" value={config.telegram.botToken} onChange={(e) => handleTelegramChange('botToken', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="123456789:ABCdefGHI..." />
              <p className="mt-1 text-xs text-content-tertiary">{i18nService.t('telegramTokenHint') || 'Bot Token（从 @BotFather 获取）'}</p>
            </div>
            {status.telegram.botUsername && (
              <div className="text-xs text-[#22c55e] bg-[rgba(34,197,94,0.1)] px-3 py-2 rounded-lg">Bot: @{status.telegram.botUsername}</div>
            )}
            <div>
              <label className={labelClass}>{i18nService.t('mediaDir') || '媒体目录'}</label>
              <div className="relative">
                <div className="w-full rounded-lg bg-surface-inset border border-border px-3 py-2 text-xs text-content truncate pr-10">
                  {config.settings?.mediaDir || <span className="text-content-tertiary">默认路径 (telegram-inbound)</span>}
                </div>
                <button type="button" onClick={handleSelectMediaDir}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-content-tertiary hover:text-content transition-colors">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" /></svg>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Discord */}
        {activePlatform === 'discord' && (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Bot Token</label>
              <input type="password" value={config.discord.botToken} onChange={(e) => handleDiscordChange('botToken', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="MTIzNDU2..." />
              <p className="mt-1 text-xs text-content-tertiary">{i18nService.t('discordTokenHint') || 'Bot Token（需要 Manage Messages 权限）'}</p>
            </div>
            <div>
              <label className={labelClass}>
                {i18nService.t('guildId') || '服务器 ID'}
                <span className="ml-1 text-content-tertiary font-normal">(可选)</span>
              </label>
              <input type="text" value={(config.discord as { botToken: string; guildId?: string }).guildId || ''} onChange={(e) => handleDiscordChange('guildId', e.target.value)} onBlur={handleSaveConfig} className={inputClass} placeholder="123456789012345678" />
            </div>
            {status.discord.botUsername && (
              <div className="text-xs text-[#22c55e] bg-[rgba(34,197,94,0.1)] px-3 py-2 rounded-lg">Bot: {status.discord.botUsername}</div>
            )}
          </div>
        )}

        {/* Error display */}
        {getLastError(activePlatform) && (
          <div className="text-xs text-[#ef4444] bg-[rgba(239,68,68,0.1)] px-3 py-2 rounded-lg">
            {getLastError(activePlatform)}
          </div>
        )}

        {/* Test Connection */}
        <div className="pt-1 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => runConnectivityTest(activePlatform)}
            disabled={isLoading || testingPlatform === activePlatform}
            className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border border-border text-content hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors active:scale-[0.98]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-1.5"><path d="M2 20h.01" /><path d="M7 20v-4" /><path d="M12 20v-8" /><path d="M17 20V8" /><path d="M22 4v16" /></svg>
            {testingPlatform === activePlatform
              ? (i18nService.t('imConnectivityTesting') || 'Testing...')
              : (i18nService.t('imConnectivityTest') || 'Test Connection')}
          </button>
          {connectivityResults[activePlatform] && (
            <span className={`inline-flex items-center gap-1 text-xs font-medium ${
              connectivityResults[activePlatform]!.verdict === 'pass'
                ? 'text-[#22c55e]' : connectivityResults[activePlatform]!.verdict === 'warn'
                  ? 'text-warning' : 'text-[#ef4444]'
            }`}>
              {connectivityResults[activePlatform]!.verdict === 'pass' ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
              )}
              {i18nService.t(`imConnectivityVerdict_${connectivityResults[activePlatform]!.verdict}`) || connectivityResults[activePlatform]!.verdict}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsIM;

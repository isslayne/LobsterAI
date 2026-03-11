import React, { useState, useEffect, useMemo, useCallback } from 'react';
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

const platformMeta: Record<IMPlatform, { label: string; icon: React.ReactNode }> = {
  dingtalk: {
    label: '钉钉',
    icon: <svg fill="#1677FF" width="16" height="16" viewBox="183 97 647 831" xmlns="http://www.w3.org/2000/svg">
      <path d="M573.7 252.5c-151.2-55.1-372.4-155.8-372.4-155.8-15.7-4.1-17.9 11.1-17.9 11.1-5 61.1 33.6 160.5 53.6 182.8 19.9 22.3 319.1 113.7 319.1 113.7s-230.1-46.4-285.6-62.4c-55.6-16-37.9 17.8-37.9 17.8 11.4 61.7 64.9 131.8 107.2 138.4 42.2 6.6 220.1 4 220.1 4s-35.5 4.1-93.2 11.9c-42.7 5.8-97 12.5-111.1 17.8-33.1 12.5 24 62.6 24 62.6 84.7 76.8 129.7 50.5 129.7 50.5 33.3-10.7 61.4-18.5 85.2-24.2l-29.5 122.4h84.6l-46.6 184.9 205.3-271.9h-107.5l22.3-38.7c0.3 0.5 0.4 0.8 0.4 0.8s76.3-122.1 105.5-184.4l0.6-1h-0.1c5-10.8 8.6-19.7 10-25.8 17-71.3-114.5-99.4-265.8-154.5z" />
    </svg>,
  },
  feishu: {
    label: '飞书',
    icon: <img src="feishu-lark.png" alt="飞书" className="w-5 h-5 object-contain" />,
  },
  telegram: {
    label: 'Telegram',
    icon: <svg fill="#26A5E4" width="16" height="16" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/>
    </svg>,
  },
  discord: {
    label: 'Discord',
    icon: <svg fill="#5865F2" width="16" height="16" viewBox="0 0 127.14 96.36" xmlns="http://www.w3.org/2000/svg">
      <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z"/>
    </svg>,
  },
};

const inputClass = 'w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent transition-colors';
const labelClass = 'block text-xs font-medium text-content-secondary mb-1.5';

interface SettingsIMProps {
  onCancel?: () => void;
  onSave?: () => void;
}

const SettingsIM: React.FC<SettingsIMProps> = ({ onCancel, onSave }) => {
  const dispatch = useDispatch();
  const { config, status, isLoading } = useSelector((state: RootState) => state.im);
  const [activePlatform, setActivePlatform] = useState<IMPlatform>('dingtalk');
  const [testingPlatform, setTestingPlatform] = useState<IMPlatform | null>(null);
  const [connectivityResults, setConnectivityResults] = useState<Partial<Record<IMPlatform, IMConnectivityTestResult>>>({});
  const [configLoaded, setConfigLoaded] = useState(false);
  const [language, setLanguage] = useState<'zh' | 'en'>(i18nService.getLanguage());

  useEffect(() => {
    const unsubscribe = i18nService.subscribe(() => setLanguage(i18nService.getLanguage()));
    return unsubscribe;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void imService.init().then(() => {
      if (!cancelled) {
        setConfigLoaded(true);
      }
    });
    return () => {
      cancelled = true;
      setConfigLoaded(false);
      imService.destroy();
    };
  }, []);

  const platforms = useMemo<IMPlatform[]>(() => getVisibleIMPlatforms(language) as IMPlatform[], [language]);

  useEffect(() => {
    if (platforms.length > 0 && !platforms.includes(activePlatform)) setActivePlatform(platforms[0]);
  }, [platforms, activePlatform]);

  const [allowedUserIdInput, setAllowedUserIdInput] = useState('');

  const handleAddAllowedUserId = useCallback(() => {
    const trimmed = allowedUserIdInput.trim();
    if (!trimmed) return;
    const current = config.telegram.allowedUserIds || [];
    if (!current.includes(trimmed)) {
      handleTelegramChange('allowedUserIds', [...current, trimmed]);
      void imService.updateConfig({ telegram: { ...config.telegram, allowedUserIds: [...current, trimmed] } });
    }
    setAllowedUserIdInput('');
  }, [allowedUserIdInput, config.telegram]);

  const handleRemoveAllowedUserId = useCallback((id: string) => {
    const current = config.telegram.allowedUserIds || [];
    const updated = current.filter((uid) => uid !== id);
    handleTelegramChange('allowedUserIds', updated);
    void imService.updateConfig({ telegram: { ...config.telegram, allowedUserIds: updated } });
  }, [config.telegram]);

  const handleDingTalkChange = (field: 'clientId' | 'clientSecret' | 'messageType' | 'cardTemplateId' | 'cardTemplateKey', value: string) => {
    dispatch(setDingTalkConfig({ [field]: value }));
  };
  const handleFeishuChange = (field: 'appId' | 'appSecret', value: string) => { dispatch(setFeishuConfig({ [field]: value })); };
  const handleTelegramChange = (field: 'botToken' | 'allowedUserIds', value: string | string[]) => { dispatch(setTelegramConfig({ [field]: value })); };
  const handleDiscordChange = (field: 'botToken' | 'guildId', value: string) => { dispatch(setDiscordConfig({ [field]: value })); };

  const handleSaveConfig = async () => {
    if (!configLoaded) return;
    await imService.updateConfig({ [activePlatform]: config[activePlatform] });
  };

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
      <div className="w-[220px] shrink-0 border-r border-border bg-sidebar overflow-y-auto py-4 px-3">
        <div className="flex items-center h-7 mb-2">
          <span className="text-[12px] font-semibold text-[#EAEAF0] tracking-[0.5px]">{i18nService.t('imBot') || 'IM 机器人'}</span>
        </div>
        <div className="h-px bg-[#2A2C40] my-1" />
        <div className="space-y-1">
        {platforms.map((platform) => {
          const meta = platformMeta[platform];
          const isEnabled = isPlatformEnabled(platform);
          const canToggle = isEnabled || canStart(platform);
          return (
            <div
              key={platform}
              onClick={() => setActivePlatform(platform)}
              className={`flex items-center h-9 px-2 rounded-[8px] cursor-pointer transition-colors ${
                activePlatform === platform
                  ? 'bg-accent-bg'
                  : 'hover:bg-accent-bg-subtle'
              }`}
            >
              <div className="flex flex-1 items-center gap-2 min-w-0">
                <div className="w-5 h-5 shrink-0 flex items-center justify-center">{meta.icon}</div>
                <span className={`text-[13px] truncate ${
                  activePlatform === platform ? 'text-accent-pale font-medium' : 'text-content-secondary'
                }`}>
                  {i18nService.t(platform) || meta.label}
                </span>
              </div>
              <div
                className={`relative w-7 h-4 rounded-full flex items-center transition-colors shrink-0 ${
                  isEnabled ? 'bg-accent' : 'bg-border'
                } ${!canToggle ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                onClick={(e) => { e.stopPropagation(); handlePlatformToggle(platform); }}
              >
                <div className={`w-3 h-3 rounded-full shadow-sm transform transition-transform ${
                  isEnabled ? 'translate-x-3.5 bg-white' : 'translate-x-0.5 bg-[#8E90A6]'
                }`} />
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {/* Right: Platform Config */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden px-7 py-6">
        {/* Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-border shrink-0">
          <div className="w-5 h-5 shrink-0 flex items-center justify-center">
            {platformMeta[activePlatform].icon}
          </div>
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

        {/* Scrollable Config Area */}
        <div className="flex-1 overflow-y-auto min-h-0 space-y-4 pt-4">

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
              <label className={labelClass}>{i18nService.t('telegramAllowedUserIds') || 'User ID 白名单'}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={allowedUserIdInput}
                  onChange={(e) => setAllowedUserIdInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddAllowedUserId(); } }}
                  className={inputClass}
                  placeholder={i18nService.t('telegramAllowedUserIdsPlaceholder') || '输入 Telegram User ID'}
                />
                <button
                  type="button"
                  onClick={handleAddAllowedUserId}
                  disabled={!allowedUserIdInput.trim()}
                  className="shrink-0 px-3 h-[34px] rounded-lg border border-accent-border bg-accent-bg text-xs text-accent font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {i18nService.t('add') || '添加'}
                </button>
              </div>
              <p className="mt-1 text-xs text-content-tertiary">{i18nService.t('telegramAllowedUserIdsHint') || '留空表示不限制，允许所有用户。可通过 @userinfobot 获取 User ID'}</p>
              {(config.telegram.allowedUserIds?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {config.telegram.allowedUserIds!.map((uid) => (
                    <span key={uid} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface-inset border border-border text-xs text-content-secondary">
                      {uid}
                      <button
                        type="button"
                        onClick={() => handleRemoveAllowedUserId(uid)}
                        className="ml-0.5 text-content-tertiary hover:text-danger transition-colors"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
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
        <div className="pt-1 flex items-center gap-3">
          <button
            type="button"
            onClick={() => runConnectivityTest(activePlatform)}
            disabled={isLoading || testingPlatform === activePlatform}
            className="inline-flex items-center gap-1.5 px-4 h-[34px] text-[13px] rounded-[8px] border border-[#2A2C40] bg-[#1C1E2C] text-[#8E90A6] hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity active:scale-[0.98]"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8E90A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
            {testingPlatform === activePlatform
              ? (i18nService.t('imConnectivityTesting') || 'Testing...')
              : (i18nService.t('imConnectivityTest') || 'Test Connection')}
          </button>
          {connectivityResults[activePlatform] && (
            connectivityResults[activePlatform]!.verdict === 'pass' ? (
              <div className="inline-flex items-center gap-1.5 px-3 h-[34px] rounded-[8px] border border-[#16A34A30] bg-[#16A34A14] text-xs text-[#4ADE80]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <span className="truncate max-w-[200px]">{i18nService.t(`imConnectivityVerdict_${connectivityResults[activePlatform]!.verdict}`) || connectivityResults[activePlatform]!.verdict}</span>
              </div>
            ) : connectivityResults[activePlatform]!.verdict === 'warn' ? (
              <div className="inline-flex items-center gap-1.5 px-3 h-[34px] rounded-[8px] border border-[#CA8A0430] bg-[#CA8A0414] text-xs text-[#FBBF24]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                <span className="truncate max-w-[200px]">{i18nService.t(`imConnectivityVerdict_${connectivityResults[activePlatform]!.verdict}`) || connectivityResults[activePlatform]!.verdict}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 h-[34px] rounded-[8px] border border-[#EF444430] bg-[#EF444414] text-xs text-[#ef4444]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                </svg>
                <span className="truncate max-w-[200px]">{i18nService.t(`imConnectivityVerdict_${connectivityResults[activePlatform]!.verdict}`) || connectivityResults[activePlatform]!.verdict}</span>
              </div>
            )
          )}
        </div>

        </div>{/* end Scrollable Config Area */}

        {/* Fixed Footer */}
        <div className="shrink-0 mt-4">
          <div className="border-t border-[#2A2C40]" />
          <div className="flex items-center justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="w-20 h-[34px] rounded-lg border border-[#2A2C40] bg-[#1C1E2C] text-[13px] text-content-secondary hover:opacity-80 transition-opacity active:scale-[0.98]"
            >
              {i18nService.t('cancel') || '取消'}
            </button>
            <button
              type="button"
              onClick={async () => { await handleSaveConfig(); onSave?.(); }}
              className="w-20 h-[34px] rounded-lg border border-accent-border bg-accent-bg text-[13px] text-accent font-medium hover:opacity-90 transition-opacity active:scale-[0.98]"
            >
              {i18nService.t('save') || '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsIM;

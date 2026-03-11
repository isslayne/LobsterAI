import React, { useState, useEffect, useCallback, useRef } from 'react';
import { i18nService } from '../../services/i18n';
import { skillService } from '../../services/skill';
import HoverSelect from '../shared/HoverSelect';

const SKILL_ID = 'imap-smtp-email';

interface ProviderPreset {
  label: string;
  imapHost: string;
  imapPort: string;
  smtpHost: string;
  smtpPort: string;
  smtpSecure: string;
  hint?: string;
}

const PROVIDER_PRESETS: Record<string, ProviderPreset> = {
  gmail: { label: 'Gmail', imapHost: 'imap.gmail.com', imapPort: '993', smtpHost: 'smtp.gmail.com', smtpPort: '587', smtpSecure: 'false', hint: 'emailHintGmail' },
  outlook: { label: 'Outlook', imapHost: 'outlook.office365.com', imapPort: '993', smtpHost: 'smtp.office365.com', smtpPort: '587', smtpSecure: 'false' },
  '163': { label: '163.com', imapHost: 'imap.163.com', imapPort: '993', smtpHost: 'smtp.163.com', smtpPort: '465', smtpSecure: 'true', hint: 'emailHint163' },
  '126': { label: '126.com', imapHost: 'imap.126.com', imapPort: '993', smtpHost: 'smtp.126.com', smtpPort: '465', smtpSecure: 'true', hint: 'emailHint163' },
  qq: { label: 'QQ Mail', imapHost: 'imap.qq.com', imapPort: '993', smtpHost: 'smtp.qq.com', smtpPort: '587', smtpSecure: 'false', hint: 'emailHintQQ' },
  custom: { label: '', imapHost: '', imapPort: '993', smtpHost: '', smtpPort: '587', smtpSecure: 'false' },
};

type EmailConnectivityCheck = {
  code: 'imap_connection' | 'smtp_connection';
  level: 'pass' | 'fail';
  message: string;
  durationMs: number;
};

type EmailConnectivityTestResult = {
  testedAt: number;
  verdict: 'pass' | 'fail';
  checks: EmailConnectivityCheck[];
};

const detectProvider = (config: Record<string, string>): string => {
  const imapHost = (config.IMAP_HOST || '').toLowerCase();
  if (imapHost.includes('gmail')) return 'gmail';
  if (imapHost.includes('outlook') || imapHost.includes('office365')) return 'outlook';
  if (imapHost === 'imap.163.com') return '163';
  if (imapHost === 'imap.126.com') return '126';
  if (imapHost.includes('qq.com')) return 'qq';
  if (imapHost) return 'custom';
  return '';
};

const inputClass = 'w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent';
const labelClass = 'block text-[11px] font-medium text-content-secondary mb-1';

const SettingsEmail: React.FC = () => {
  const [provider, setProvider] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [imapHost, setImapHost] = useState('');
  const [imapPort, setImapPort] = useState('993');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpSecure, setSmtpSecure] = useState('false');
  const [imapTls, setImapTls] = useState('true');
  const [mailbox, setMailbox] = useState('INBOX');
  const [loading, setLoading] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [connectivityResult, setConnectivityResult] = useState<EmailConnectivityTestResult | null>(null);
  const [connectivityError, setConnectivityError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const persistInFlightRef = useRef(false);
  const persistQueuedRef = useRef(false);
  const latestConfigRef = useRef<Record<string, string>>({});

  useEffect(() => {
    const loadConfig = async () => {
      const config = await skillService.getSkillConfig(SKILL_ID);
      if (config.IMAP_USER) setEmail(config.IMAP_USER);
      if (config.IMAP_PASS) setPassword(config.IMAP_PASS);
      if (config.IMAP_HOST) setImapHost(config.IMAP_HOST);
      if (config.IMAP_PORT) setImapPort(config.IMAP_PORT);
      if (config.SMTP_HOST) setSmtpHost(config.SMTP_HOST);
      if (config.SMTP_PORT) setSmtpPort(config.SMTP_PORT);
      if (config.SMTP_SECURE) setSmtpSecure(config.SMTP_SECURE);
      if (config.IMAP_TLS) setImapTls(config.IMAP_TLS);
      if (config.IMAP_MAILBOX) setMailbox(config.IMAP_MAILBOX);
      const detected = detectProvider(config);
      if (detected) setProvider(detected);
      setLoading(false);
    };
    loadConfig();
  }, []);

  useEffect(() => { return () => { isMountedRef.current = false; }; }, []);

  const buildConfig = useCallback((): Record<string, string> => ({
    IMAP_HOST: imapHost, IMAP_PORT: imapPort, IMAP_USER: email, IMAP_PASS: password,
    IMAP_TLS: imapTls, IMAP_REJECT_UNAUTHORIZED: 'true', IMAP_MAILBOX: mailbox,
    SMTP_HOST: smtpHost, SMTP_PORT: smtpPort, SMTP_SECURE: smtpSecure,
    SMTP_USER: email, SMTP_PASS: password, SMTP_FROM: email, SMTP_REJECT_UNAUTHORIZED: 'true',
  }), [email, imapHost, imapPort, imapTls, mailbox, password, smtpHost, smtpPort, smtpSecure]);

  useEffect(() => { latestConfigRef.current = buildConfig(); }, [buildConfig]);

  const flushPersistQueue = useCallback(async () => {
    if (persistInFlightRef.current) return;
    persistInFlightRef.current = true;
    while (persistQueuedRef.current) {
      persistQueuedRef.current = false;
      await skillService.setSkillConfig(SKILL_ID, latestConfigRef.current);
    }
    persistInFlightRef.current = false;
  }, []);

  const queuePersist = useCallback(() => {
    latestConfigRef.current = buildConfig();
    persistQueuedRef.current = true;
    void flushPersistQueue();
  }, [buildConfig, flushPersistQueue]);

  const handleProviderChange = (newProvider: string) => {
    setProvider(newProvider);
    if (newProvider && newProvider !== 'custom') {
      const preset = PROVIDER_PRESETS[newProvider];
      if (preset) {
        setImapHost(preset.imapHost); setImapPort(preset.imapPort);
        setSmtpHost(preset.smtpHost); setSmtpPort(preset.smtpPort);
        setSmtpSecure(preset.smtpSecure); setImapTls('true');
      }
      return;
    }
    if (newProvider === 'custom') {
      const preset = PROVIDER_PRESETS.custom;
      setImapHost(preset.imapHost); setImapPort(preset.imapPort);
      setSmtpHost(preset.smtpHost); setSmtpPort(preset.smtpPort);
      setSmtpSecure(preset.smtpSecure); setImapTls('true');
    }
  };

  const handleConnectivityTest = async () => {
    setConnectivityError(null); setConnectivityResult(null); setIsTesting(true);
    const result = await skillService.testEmailConnectivity(SKILL_ID, buildConfig());
    if (result) setConnectivityResult(result);
    else setConnectivityError(i18nService.t('connectionFailed') || 'Connection failed');
    setIsTesting(false);
  };

  const currentPreset = provider ? PROVIDER_PRESETS[provider] : null;
  const hintKey = currentPreset?.hint;
  const canTest = Boolean(email && password && imapHost && smtpHost);

  if (loading) {
    return <div className="text-xs text-content-secondary py-4">{i18nService.t('loading') || 'Loading...'}...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="pb-2">
        <h2 className="text-[14px] font-semibold text-[#EAEAF0] tracking-[0.5px] mb-1">
          {i18nService.t('emailTab') || '邮箱'}
        </h2>
        <p className="text-xs text-content-secondary">
          {i18nService.t('emailDesc') || '配置 IMAP/SMTP 邮件服务，用于邮件通知和接收任务'}
        </p>
      </div>
      {/* Provider Selection */}
      <div>
        <label className={labelClass}>{i18nService.t('emailProvider') || 'Email Provider'}</label>
        <HoverSelect
          value={provider}
          onChange={(v) => { handleProviderChange(v); queuePersist(); }}
          options={[
            { value: '', label: i18nService.t('emailSelectProvider') || 'Select provider...' },
            ...Object.entries(PROVIDER_PRESETS).map(([key, preset]) => ({
              value: key,
              label: key === 'custom' ? (i18nService.t('emailCustomProvider') || 'Custom') : preset.label,
            })),
          ]}
          placeholder={i18nService.t('emailSelectProvider') || 'Select provider...'}
        />
      </div>

      {/* Hint */}
      {hintKey && (
        <div className="text-xs text-content-secondary bg-accent-bg border border-accent-border rounded-lg px-3 py-2">
          {i18nService.t(hintKey) || ''}
        </div>
      )}

      {/* Email */}
      <div>
        <label className={labelClass}>{i18nService.t('emailAddress') || 'Email'}</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={queuePersist} className={inputClass} placeholder="your@email.com" />
      </div>

      {/* Password */}
      <div>
        <label className={labelClass}>{i18nService.t('emailPassword') || 'Password'}</label>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={queuePersist}
            className={`${inputClass} pr-9`}
            placeholder={i18nService.t('emailPasswordPlaceholder') || 'App password'}
          />
          <button type="button" onClick={() => setShowPassword(!showPassword)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-content-tertiary hover:text-content-secondary">
            {showPassword ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
            )}
          </button>
        </div>
      </div>

      {/* Advanced Settings */}
      <button type="button" onClick={() => setShowAdvanced(!showAdvanced)}
        className="flex items-center gap-1 text-xs text-content-secondary hover:text-accent transition-colors">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transition-transform ${showAdvanced ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9" /></svg>
        {i18nService.t('emailAdvancedSettings') || 'Advanced Settings'}
      </button>

      {showAdvanced && (
        <div className="space-y-3 pl-3 border-l-2 border-border">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelClass}>IMAP Host</label>
              <input type="text" value={imapHost} onChange={(e) => setImapHost(e.target.value)} onBlur={queuePersist} className={inputClass} placeholder="imap.example.com" /></div>
            <div><label className={labelClass}>IMAP Port</label>
              <input type="text" value={imapPort} onChange={(e) => setImapPort(e.target.value)} onBlur={queuePersist} className={inputClass} placeholder="993" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelClass}>SMTP Host</label>
              <input type="text" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} onBlur={queuePersist} className={inputClass} placeholder="smtp.example.com" /></div>
            <div><label className={labelClass}>SMTP Port</label>
              <input type="text" value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} onBlur={queuePersist} className={inputClass} placeholder="587" /></div>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-content cursor-pointer">
              <input type="checkbox" checked={imapTls === 'true'} onChange={(e) => setImapTls(e.target.checked ? 'true' : 'false')} onBlur={queuePersist} className="h-3.5 w-3.5 accent-[var(--t-accent)] rounded" />
              IMAP TLS
            </label>
            <label className="flex items-center gap-2 text-xs text-content cursor-pointer">
              <input type="checkbox" checked={smtpSecure === 'true'} onChange={(e) => setSmtpSecure(e.target.checked ? 'true' : 'false')} onBlur={queuePersist} className="h-3.5 w-3.5 accent-[var(--t-accent)] rounded" />
              SMTP SSL
            </label>
          </div>
          <div><label className={labelClass}>{i18nService.t('emailMailbox') || 'Mailbox'}</label>
            <input type="text" value={mailbox} onChange={(e) => setMailbox(e.target.value)} onBlur={queuePersist} className={inputClass} placeholder="INBOX" /></div>
        </div>
      )}

      {/* Test Connection */}
      <div className="space-y-2 pt-1">
        <button type="button" onClick={handleConnectivityTest} disabled={isTesting || !canTest}
          className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border border-border text-content hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors active:scale-[0.98]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>
          {isTesting ? (i18nService.t('imConnectivityTesting') || 'Testing...') : (i18nService.t('imConnectivityTest') || 'Test Connection')}
        </button>

        {connectivityError && (
          <div className="text-xs text-[#ef4444]">{connectivityError}</div>
        )}

        {connectivityResult && (
          <div className="space-y-2">
            <div className={`flex items-center gap-1 text-xs ${connectivityResult.verdict === 'pass' ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
              {connectivityResult.verdict === 'pass' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
              )}
              {connectivityResult.verdict === 'pass' ? (i18nService.t('connectionSuccess') || 'Connected') : (i18nService.t('connectionFailed') || 'Failed')}
            </div>
            {connectivityResult.checks.map((check) => (
              <div key={check.code} className="rounded-lg border border-border px-2.5 py-2 bg-surface-inset">
                <div className={`text-xs font-medium ${check.level === 'pass' ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
                  {check.code === 'imap_connection' ? 'IMAP' : 'SMTP'}
                </div>
                <div className="mt-0.5 text-xs text-content-secondary">{check.message}</div>
                <div className="mt-0.5 text-[11px] text-content-tertiary">{check.durationMs}ms</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsEmail;

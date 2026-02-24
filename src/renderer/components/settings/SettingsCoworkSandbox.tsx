import React, { useState, useEffect, useCallback } from 'react';
import { coworkService } from '../../services/cowork';
import { i18nService } from '../../services/i18n';
import type { CoworkExecutionMode, CoworkSandboxStatus, CoworkSandboxProgress } from '../../types/cowork';

export interface SettingsCoworkSandboxProps {
  executionMode: CoworkExecutionMode;
  onExecutionModeChange: (mode: CoworkExecutionMode) => void;
  codeExecutionEnabled?: boolean;
  onCodeExecutionEnabledChange?: (enabled: boolean) => void;
}

const SettingsCoworkSandbox: React.FC<SettingsCoworkSandboxProps> = ({
  executionMode,
  onExecutionModeChange,
  codeExecutionEnabled = true,
  onCodeExecutionEnabledChange,
}) => {
  const [sandboxStatus, setSandboxStatus] = useState<CoworkSandboxStatus | null>(null);
  const [sandboxLoading, setSandboxLoading] = useState(true);
  const [sandboxProgress, setSandboxProgress] = useState<CoworkSandboxProgress | null>(null);
  const [sandboxInstalling, setSandboxInstalling] = useState(false);

  const loadSandboxStatus = useCallback(async () => {
    setSandboxLoading(true);
    try {
      const status = await coworkService.getSandboxStatus();
      setSandboxStatus(status);
      if (status?.progress) setSandboxProgress(status.progress);
    } catch (err) {
      console.error('Failed to load sandbox status:', err);
      setSandboxStatus(null);
    } finally {
      setSandboxLoading(false);
    }
  }, []);

  useEffect(() => { loadSandboxStatus(); }, [loadSandboxStatus]);

  useEffect(() => {
    const unsubscribe = coworkService.onSandboxDownloadProgress((progress) => {
      setSandboxProgress(progress);
      if (progress.percent !== undefined && progress.percent >= 1) {
        void loadSandboxStatus();
      }
    });
    return () => unsubscribe();
  }, [loadSandboxStatus]);

  const sandboxDisabled = !sandboxStatus?.runtimeReady || !sandboxStatus?.imageReady;
  const sandboxPercent = sandboxProgress?.percent !== undefined
    ? Math.min(100, Math.round(sandboxProgress.percent * 100))
    : null;

  const sandboxStageLabel = sandboxProgress?.stage === 'runtime'
    ? (i18nService.t('coworkSandboxDownloadingRuntime') || 'Downloading runtime...')
    : (i18nService.t('coworkSandboxDownloadingImage') || 'Downloading image...');

  const sandboxStatusHint = sandboxLoading
    ? (i18nService.t('loading') || 'Loading...')
    : sandboxStatus
      ? sandboxStatus.runtimeReady && sandboxStatus.imageReady
        ? (i18nService.t('coworkSandboxReady') || 'Sandbox ready')
        : !sandboxStatus.supported
          ? (i18nService.t('coworkSandboxNotSupported') || 'Not supported on this platform')
          : (i18nService.t('coworkSandboxNotInstalled') || 'Sandbox not installed')
      : null;

  const handleInstall = async () => {
    setSandboxInstalling(true);
    try {
      await coworkService.installSandbox();
    } catch (err) {
      console.error('Failed to install sandbox:', err);
    } finally {
      setSandboxInstalling(false);
    }
  };

  const executionModes: Array<{ value: CoworkExecutionMode; labelKey: string; hintKey: string }> = [
    { value: 'auto', labelKey: 'coworkExecutionModeAuto', hintKey: 'coworkExecutionModeAutoHint' },
    { value: 'local', labelKey: 'coworkExecutionModeLocal', hintKey: 'coworkExecutionModeLocalHint' },
    { value: 'sandbox', labelKey: 'coworkExecutionModeSandbox', hintKey: 'coworkExecutionModeSandboxHint' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[14px] font-semibold text-[#EAEAF0] tracking-[0.5px] mb-1">
          {i18nService.t('coworkSandbox') || '沙箱'}
        </h2>
        <p className="text-xs text-content-secondary">
          {i18nService.t('coworkSandboxDesc') || '配置代码执行沙箱环境'}
        </p>
      </div>

      {/* 启用代码执行 toggle */}
      <div className="space-y-0 -mt-2">
        <div className="flex items-center justify-between py-1">
          <span className="text-sm font-medium text-content">
            {i18nService.t('coworkCodeExecutionEnabled') || '启用代码执行'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={codeExecutionEnabled}
            onClick={() => onCodeExecutionEnabledChange?.(!codeExecutionEnabled)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              codeExecutionEnabled ? 'bg-accent' : 'bg-border'
            }`}
          >
            <span className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
              codeExecutionEnabled ? 'bg-white translate-x-[18px]' : 'bg-content-secondary translate-x-[3px]'
            }`} />
          </button>
        </div>
        <div className="border-t border-border" />
      </div>

      <div className={`space-y-3 ${codeExecutionEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
        <label className="block text-sm font-medium text-content">
          {i18nService.t('coworkExecutionMode') || 'Execution Mode'}
        </label>
        <div className="grid grid-cols-3 gap-3">
          {executionModes.map((option) => {
            const isDisabled = option.value === 'sandbox' && sandboxDisabled;
            const isSelected = executionMode === option.value;
            return (
              <label
                key={option.value}
                className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-center transition-colors ${
                  isDisabled
                    ? 'cursor-not-allowed opacity-60 border-border'
                    : isSelected
                      ? 'cursor-pointer border-accent bg-accent-bg'
                      : 'cursor-pointer border-border hover:border-accent-border'
                }`}
              >
                <input
                  type="radio"
                  name="cowork-execution-mode"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => onExecutionModeChange(option.value)}
                  disabled={isDisabled}
                  className="sr-only"
                />
                {option.value === 'auto' && (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={isSelected ? 'text-accent' : 'text-content-tertiary'}>
                    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                  </svg>
                )}
                {option.value === 'local' && (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={isSelected ? 'text-accent' : 'text-content-tertiary'}>
                    <rect x="2" y="3" width="20" height="14" rx="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                )}
                {option.value === 'sandbox' && (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={isSelected ? 'text-accent' : 'text-content-tertiary'}>
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                    <line x1="12" y1="22.08" x2="12" y2="12" />
                  </svg>
                )}
                <span className={`text-xs font-medium ${isSelected ? 'text-accent' : 'text-content'}`}>
                  {i18nService.t(option.labelKey) || option.value}
                </span>
                <span className="text-[10px] text-content-secondary leading-tight">
                  {i18nService.t(option.hintKey) || ''}
                </span>
              </label>
            );
          })}
        </div>

        {/* Status hint */}
        {sandboxStatusHint && (
          <div className="flex items-center gap-2 text-xs text-content-secondary">
            {sandboxStatus?.runtimeReady && sandboxStatus?.imageReady ? (
              <span className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0" />
            ) : sandboxStatus && !sandboxStatus.supported ? (
              <span className="w-2 h-2 rounded-full bg-warning shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-warning shrink-0" />
            )}
            {sandboxStatusHint}
          </div>
        )}

        {/* Download progress */}
        {sandboxProgress && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-content-secondary">
              <span>{sandboxStageLabel}</span>
              {sandboxPercent !== null && <span>{sandboxPercent}%</span>}
            </div>
            <div className="h-2 rounded-full bg-surface-inset overflow-hidden">
              <div
                className="h-full bg-accent transition-all rounded-full"
                style={{ width: `${sandboxPercent ?? 0}%` }}
              />
            </div>
          </div>
        )}

        {/* Install button */}
        {sandboxDisabled && sandboxStatus?.supported && (
          <button
            type="button"
            onClick={handleInstall}
            disabled={sandboxInstalling || sandboxLoading}
            className="inline-flex items-center px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors disabled:opacity-50 active:scale-[0.98]"
          >
            {sandboxInstalling
              ? (i18nService.t('coworkSandboxInstalling') || 'Installing...')
              : (i18nService.t('coworkSandboxInstall') || 'Install Sandbox')}
          </button>
        )}

        {sandboxDisabled && !sandboxStatus?.supported && !sandboxLoading && (
          <div className="text-xs text-accent">
            {i18nService.t('coworkSandboxSelectionBlocked') || 'Sandbox is not available on this platform'}
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsCoworkSandbox;

import React, { useState, useEffect, useCallback } from 'react';
import { coworkService } from '../../services/cowork';
import { i18nService } from '../../services/i18n';
import type { CoworkExecutionMode, CoworkSandboxStatus, CoworkSandboxProgress } from '../../types/cowork';

export interface SettingsCoworkSandboxProps {
  executionMode: CoworkExecutionMode;
  onExecutionModeChange: (mode: CoworkExecutionMode) => void;
}

const SettingsCoworkSandbox: React.FC<SettingsCoworkSandboxProps> = ({
  executionMode,
  onExecutionModeChange,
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
      <div className="space-y-3">
        <label className="block text-sm font-medium text-content">
          {i18nService.t('coworkExecutionMode') || 'Execution Mode'}
        </label>
        <div className="space-y-2">
          {executionModes.map((option) => {
            const isDisabled = option.value === 'sandbox' && sandboxDisabled;
            const isSelected = executionMode === option.value;
            return (
              <label
                key={option.value}
                className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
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
                  className="mt-0.5 accent-[var(--t-accent)]"
                />
                <span>
                  <span className={`block font-medium ${isSelected ? 'text-accent' : 'text-content'}`}>
                    {i18nService.t(option.labelKey) || option.value}
                  </span>
                  <span className="block text-xs text-content-secondary mt-0.5">
                    {i18nService.t(option.hintKey) || ''}
                  </span>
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

import React, { useState } from 'react';
import { i18nService } from '../../services/i18n';
import type { AppConfig } from '../../config';

type ProvidersConfig = NonNullable<AppConfig['providers']>;
type ProviderConfig = ProvidersConfig[string];
type Model = NonNullable<ProviderConfig['models']>[number];

export interface SettingsModelProps {
  providers: ProvidersConfig;
  onProvidersChange: (providers: ProvidersConfig) => void;
  activeProvider: string;
  onActiveProviderChange: (provider: string) => void;
}

const SettingsModel: React.FC<SettingsModelProps> = ({
  providers, onProvidersChange, activeProvider, onActiveProviderChange,
}) => {
  const [showApiKey, setShowApiKey] = useState(false);
  const providerEntries = Object.entries(providers);
  const currentProvider = providers[activeProvider];

  const updateProvider = (key: string, updates: Partial<ProviderConfig>) => {
    onProvidersChange({ ...providers, [key]: { ...providers[key], ...updates } });
  };

  const handleAddModel = () => {
    if (!currentProvider) return;
    const name = prompt(i18nService.t('modelName'));
    if (!name?.trim()) return;
    const id = prompt(i18nService.t('modelId'));
    if (!id?.trim()) return;
    const newModel: Model = { id: id.trim(), name: name.trim(), supportsImage: false };
    const models = [...(currentProvider.models || []), newModel];
    updateProvider(activeProvider, { models });
  };

  const handleRemoveModel = (modelId: string) => {
    if (!currentProvider) return;
    const models = (currentProvider.models || []).filter(m => m.id !== modelId);
    updateProvider(activeProvider, { models });
  };

  return (
    <div className="space-y-6">
      {/* Provider tabs */}
      <div className="flex flex-wrap gap-2">
        {providerEntries.map(([key, config]) => (
          <button
            key={key}
            type="button"
            onClick={() => onActiveProviderChange(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              activeProvider === key
                ? 'border-accent text-accent bg-accent-bg'
                : config.enabled
                  ? 'border-success/30 text-success bg-success/5'
                  : 'border-border text-content-secondary hover:border-accent/50'
            }`}
          >
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>

      {currentProvider && (
        <div className="space-y-5">
          {/* Enable toggle */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-content">{i18nService.t('enableProvider') || '启用'}</span>
            <button
              type="button"
              role="switch"
              aria-checked={currentProvider.enabled}
              onClick={() => updateProvider(activeProvider, { enabled: !currentProvider.enabled })}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full ${currentProvider.enabled ? 'bg-accent' : 'bg-content-tertiary/40'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${currentProvider.enabled ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>

          {/* API Key */}
          <div>
            <label className="block text-xs font-medium text-content-secondary mb-1.5">API Key</label>
            <div className="flex gap-2">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={currentProvider.apiKey || ''}
                onChange={(e) => updateProvider(activeProvider, { apiKey: e.target.value })}
                className="flex-1 rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-1 focus:ring-accent/40"
                placeholder="sk-..."
              />
              <button type="button" onClick={() => setShowApiKey(!showApiKey)} className="px-3 py-2 rounded-lg border border-border text-xs text-content-secondary hover:bg-surface-hover">
                {showApiKey ? i18nService.t('hide') || 'Hide' : i18nService.t('show') || 'Show'}
              </button>
            </div>
          </div>

          {/* Base URL */}
          <div>
            <label className="block text-xs font-medium text-content-secondary mb-1.5">Base URL</label>
            <input
              type="text"
              value={currentProvider.baseUrl || ''}
              onChange={(e) => updateProvider(activeProvider, { baseUrl: e.target.value })}
              className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-1 focus:ring-accent/40"
            />
          </div>

          {/* Models */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-content-secondary">{i18nService.t('models') || '模型'}</label>
              <button type="button" onClick={handleAddModel} className="text-xs text-accent hover:text-accent-light">
                + {i18nService.t('addModel') || '添加模型'}
              </button>
            </div>
            <div className="space-y-1">
              {(currentProvider.models || []).map((model) => (
                <div key={model.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface-inset text-xs">
                  <div>
                    <span className="text-content font-medium">{model.name}</span>
                    <span className="text-content-tertiary ml-2">{model.id}</span>
                  </div>
                  <button type="button" onClick={() => handleRemoveModel(model.id)} className="text-danger/60 hover:text-danger">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                  </button>
                </div>
              ))}
              {(!currentProvider.models || currentProvider.models.length === 0) && (
                <div className="text-xs text-content-tertiary text-center py-4">{i18nService.t('noModels') || '暂无模型'}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsModel;

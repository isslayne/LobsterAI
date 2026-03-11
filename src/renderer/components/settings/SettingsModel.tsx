import React, { useState, useRef, useMemo } from 'react';
import { i18nService } from '../../services/i18n';
import { encryptWithPassword, decryptWithPassword, decryptSecret, type EncryptedPayload, type PasswordEncryptedPayload } from '../../services/encryption';
import { APP_ID, EXPORT_FORMAT_TYPE, EXPORT_PASSWORD } from '../../constants/app';
import { type AppConfig, getVisibleProviders } from '../../config';
import {
  OpenAIIcon, GeminiIcon, AnthropicIcon, DeepSeekIcon, MoonshotIcon,
  ZhipuIcon, MiniMaxIcon, QwenIcon, VolcengineIcon, OpenRouterIcon, OllamaIcon, CustomProviderIcon,
} from '../icons/providers';

type ProvidersConfig = NonNullable<AppConfig['providers']>;
type ProviderConfig = ProvidersConfig[string];
type Model = NonNullable<ProviderConfig['models']>[number];

const providerKeys = [
  'openai', 'gemini', 'anthropic', 'deepseek', 'moonshot',
  'zhipu', 'minimax', 'volcengine', 'qwen', 'openrouter', 'ollama', 'custom',
] as const;

type ProviderType = (typeof providerKeys)[number];

const providerMeta: Record<ProviderType, { label: string; icon: React.ReactNode }> = {
  openai: { label: 'OpenAI', icon: <OpenAIIcon /> },
  gemini: { label: 'Gemini', icon: <GeminiIcon /> },
  anthropic: { label: 'Anthropic', icon: <AnthropicIcon /> },
  deepseek: { label: 'DeepSeek', icon: <DeepSeekIcon /> },
  moonshot: { label: 'Moonshot', icon: <MoonshotIcon /> },
  zhipu: { label: 'Zhipu', icon: <ZhipuIcon /> },
  minimax: { label: 'MiniMax', icon: <MiniMaxIcon /> },
  volcengine: { label: 'Volcengine', icon: <VolcengineIcon /> },
  qwen: { label: 'Qwen', icon: <QwenIcon /> },
  openrouter: { label: 'OpenRouter', icon: <OpenRouterIcon /> },
  ollama: { label: 'Ollama', icon: <OllamaIcon /> },
  custom: { label: 'Custom', icon: <CustomProviderIcon /> },
};

const providerSwitchableDefaultBaseUrls: Partial<Record<ProviderType, { anthropic: string; openai: string }>> = {
  deepseek: { anthropic: 'https://api.deepseek.com/anthropic', openai: 'https://api.deepseek.com' },
  moonshot: { anthropic: 'https://api.moonshot.cn/anthropic', openai: 'https://api.moonshot.cn/v1' },
  zhipu: { anthropic: 'https://open.bigmodel.cn/api/anthropic', openai: 'https://open.bigmodel.cn/api/paas/v4' },
  minimax: { anthropic: 'https://api.minimaxi.com/anthropic', openai: 'https://api.minimaxi.com/v1' },
  volcengine: { anthropic: 'https://ark.cn-beijing.volces.com/api/v3/anthropic', openai: 'https://ark.cn-beijing.volces.com/api/v3' },
  qwen: { anthropic: 'https://dashscope.aliyuncs.com/apps/anthropic', openai: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  openrouter: { anthropic: 'https://openrouter.ai/api', openai: 'https://openrouter.ai/api/v1' },
  ollama: { anthropic: 'http://localhost:11434', openai: 'http://localhost:11434/v1' },
  custom: { anthropic: '', openai: '' },
};

const providerRequiresApiKey = (provider: string) => provider !== 'ollama';
const normalizeBaseUrl = (baseUrl: string): string => baseUrl.trim().replace(/\/+$/, '').toLowerCase();

const getFixedApiFormatForProvider = (provider: string): 'anthropic' | 'openai' | null => {
  if (provider === 'openai' || provider === 'gemini') return 'openai';
  if (provider === 'anthropic') return 'anthropic';
  return null;
};

const getEffectiveApiFormat = (provider: string, value: unknown): 'anthropic' | 'openai' =>
  getFixedApiFormatForProvider(provider) ?? (value === 'openai' ? 'openai' : 'anthropic');

const shouldShowApiFormatSelector = (provider: string): boolean =>
  getFixedApiFormatForProvider(provider) === null;

const shouldAutoSwitchProviderBaseUrl = (provider: ProviderType, currentBaseUrl: string): boolean => {
  const defaults = providerSwitchableDefaultBaseUrls[provider];
  if (!defaults) return false;
  const normalizedCurrent = normalizeBaseUrl(currentBaseUrl);
  return normalizedCurrent === normalizeBaseUrl(defaults.anthropic) || normalizedCurrent === normalizeBaseUrl(defaults.openai);
};

const buildOpenAICompatibleChatCompletionsUrl = (baseUrl: string, provider: string): string => {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  if (!normalized) return '/v1/chat/completions';
  if (normalized.endsWith('/chat/completions')) return normalized;
  const isGeminiLike = provider === 'gemini' || normalized.includes('generativelanguage.googleapis.com');
  if (isGeminiLike) {
    if (normalized.endsWith('/v1beta/openai') || normalized.endsWith('/v1/openai')) return `${normalized}/chat/completions`;
    if (normalized.endsWith('/v1beta') || normalized.endsWith('/v1')) {
      const betaBase = normalized.endsWith('/v1') ? `${normalized.slice(0, -3)}v1beta` : normalized;
      return `${betaBase}/openai/chat/completions`;
    }
    return `${normalized}/v1beta/openai/chat/completions`;
  }
  // Handle /v1, /v4 etc. versioned paths
  if (/\/v\d+$/.test(normalized)) return `${normalized}/chat/completions`;
  return `${normalized}/v1/chat/completions`;
};

const buildOpenAIResponsesUrl = (baseUrl: string): string => {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  if (!normalized) return '/v1/responses';
  if (normalized.endsWith('/responses')) return normalized;
  if (normalized.endsWith('/v1')) return `${normalized}/responses`;
  return `${normalized}/v1/responses`;
};

const shouldUseOpenAIResponsesForProvider = (provider: string): boolean => (
  provider === 'openai'
);

const shouldUseMaxCompletionTokensForOpenAI = (provider: string, modelId?: string): boolean => {
  if (provider !== 'openai') return false;
  const normalizedModel = (modelId ?? '').toLowerCase();
  const resolvedModel = normalizedModel.includes('/')
    ? normalizedModel.slice(normalizedModel.lastIndexOf('/') + 1)
    : normalizedModel;
  return resolvedModel.startsWith('gpt-5')
    || resolvedModel.startsWith('o1')
    || resolvedModel.startsWith('o3')
    || resolvedModel.startsWith('o4');
};

const CONNECTIVITY_TEST_TOKEN_BUDGET = 64;

// Import/Export types
interface ProviderExportEntry {
  enabled: boolean;
  apiKey: PasswordEncryptedPayload;
  baseUrl: string;
  apiFormat?: 'anthropic' | 'openai';
  codingPlanEnabled?: boolean;
  models?: Model[];
}

interface ProvidersExportPayload {
  type: typeof EXPORT_FORMAT_TYPE;
  version: 2;
  exportedAt: string;
  encryption: { algorithm: 'AES-GCM'; keySource: 'password'; keyDerivation: 'PBKDF2' };
  providers: Record<string, ProviderExportEntry>;
}

interface ProvidersImportEntry {
  enabled?: boolean;
  apiKey?: EncryptedPayload | PasswordEncryptedPayload | string;
  apiKeyEncrypted?: string;
  apiKeyIv?: string;
  baseUrl?: string;
  apiFormat?: 'anthropic' | 'openai' | 'native';
  codingPlanEnabled?: boolean;
  models?: Model[];
}

interface ProvidersImportPayload {
  type?: string;
  version?: number;
  encryption?: { algorithm?: string; keySource?: string; keyDerivation?: string };
  providers?: Record<string, ProvidersImportEntry>;
}

export interface SettingsModelProps {
  providers: ProvidersConfig;
  onProvidersChange: (providers: ProvidersConfig) => void;
  activeProvider: string;
  onActiveProviderChange: (provider: string) => void;
  error?: string | null;
  onError?: (error: string | null) => void;
  onNotice?: (notice: string | null) => void;
  onSave: () => void | Promise<void>;
  onCancel: () => void;
  isSaving?: boolean;
}

const SettingsModel: React.FC<SettingsModelProps> = ({
  providers, onProvidersChange, activeProvider, onActiveProviderChange,
  onError, onNotice, onSave, onCancel, isSaving,
}) => {
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Model CRUD modal state
  const [showModelModal, setShowModelModal] = useState(false);
  const [isModelModalExiting, setIsModelModalExiting] = useState(false);
  const [isEditingModel, setIsEditingModel] = useState(false);
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [newModelName, setNewModelName] = useState('');
  const [newModelId, setNewModelId] = useState('');
  const [newModelSupportsImage, setNewModelSupportsImage] = useState(false);
  const [modelFormError, setModelFormError] = useState<string | null>(null);

  const language = i18nService.getLanguage();
  const visibleProviderKeys = useMemo(() => getVisibleProviders(language), [language]);

  const currentProvider = providers[activeProvider];

  const updateProvider = (key: string, updates: Partial<ProviderConfig>) => {
    onProvidersChange({ ...providers, [key]: { ...providers[key], ...updates } });
  };

  const toggleProviderEnabled = (provider: string) => {
    const config = providers[provider];
    const isEnabling = !config.enabled;
    if (isEnabling && providerRequiresApiKey(provider) && !config.apiKey.trim()) {
      onError?.(i18nService.t('apiKeyRequired'));
      return;
    }
    updateProvider(provider, { enabled: !config.enabled });
  };

  const handleApiFormatChange = (provider: string, format: 'anthropic' | 'openai') => {
    const current = providers[provider];
    const updates: Partial<ProviderConfig> = { apiFormat: format };
    if (shouldAutoSwitchProviderBaseUrl(provider as ProviderType, current.baseUrl)) {
      const defaults = providerSwitchableDefaultBaseUrls[provider as ProviderType];
      if (defaults) updates.baseUrl = defaults[format];
    }
    updateProvider(provider, updates);
  };

  // Test connection
  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    const providerConfig = providers[activeProvider];
    if (providerRequiresApiKey(activeProvider) && !providerConfig.apiKey) {
      setTestResult({ success: false, message: i18nService.t('apiKeyRequired') });
      setIsTesting(false);
      return;
    }
    const firstModel = providerConfig.models?.[0];
    if (!firstModel) {
      setTestResult({ success: false, message: i18nService.t('noModelsConfigured') || 'No models configured' });
      setIsTesting(false);
      return;
    }
    try {
      let response: Awaited<ReturnType<typeof window.electron.api.fetch>>;
      let normalizedBaseUrl = providerConfig.baseUrl.replace(/\/+$/, '');
      let useAnthropicFormat = getEffectiveApiFormat(activeProvider, providerConfig.apiFormat) === 'anthropic';

      // Coding Plan endpoint switching for test connection
      if (activeProvider === 'zhipu' && providerConfig.codingPlanEnabled) {
        if (useAnthropicFormat) {
          normalizedBaseUrl = 'https://open.bigmodel.cn/api/anthropic';
        } else {
          normalizedBaseUrl = 'https://open.bigmodel.cn/api/coding/paas/v4';
          useAnthropicFormat = false;
        }
      }
      if (activeProvider === 'qwen' && providerConfig.codingPlanEnabled) {
        if (useAnthropicFormat) {
          normalizedBaseUrl = 'https://coding.dashscope.aliyuncs.com/apps/anthropic';
        } else {
          normalizedBaseUrl = 'https://coding.dashscope.aliyuncs.com/v1';
          useAnthropicFormat = false;
        }
      }
      if (activeProvider === 'volcengine' && providerConfig.codingPlanEnabled) {
        if (useAnthropicFormat) {
          normalizedBaseUrl = 'https://ark.cn-beijing.volces.com/api/v3/anthropic';
        } else {
          normalizedBaseUrl = 'https://ark.cn-beijing.volces.com/api/v3';
          useAnthropicFormat = false;
        }
      }
      if (activeProvider === 'moonshot' && providerConfig.codingPlanEnabled) {
        if (useAnthropicFormat) {
          normalizedBaseUrl = 'https://api.kimi.com/coding';
        } else {
          normalizedBaseUrl = 'https://api.kimi.com/coding/v1';
          useAnthropicFormat = false;
        }
      }
      if (useAnthropicFormat) {
        const anthropicUrl = normalizedBaseUrl.endsWith('/v1')
          ? `${normalizedBaseUrl}/messages`
          : `${normalizedBaseUrl}/v1/messages`;
        response = await window.electron.api.fetch({
          url: anthropicUrl, method: 'POST',
          headers: { 'x-api-key': providerConfig.apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: firstModel.id, max_tokens: CONNECTIVITY_TEST_TOKEN_BUDGET, messages: [{ role: 'user', content: 'Hi' }] }),
        });
      } else {
        const useResponsesApi = shouldUseOpenAIResponsesForProvider(activeProvider);
        const openaiUrl = useResponsesApi
          ? buildOpenAIResponsesUrl(normalizedBaseUrl)
          : buildOpenAICompatibleChatCompletionsUrl(normalizedBaseUrl, activeProvider);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (providerConfig.apiKey) headers.Authorization = `Bearer ${providerConfig.apiKey}`;
        const openAIRequestBody: Record<string, unknown> = useResponsesApi
          ? {
              model: firstModel.id,
              input: [{ role: 'user', content: [{ type: 'input_text', text: 'Hi' }] }],
              max_output_tokens: CONNECTIVITY_TEST_TOKEN_BUDGET,
            }
          : {
              model: firstModel.id,
              messages: [{ role: 'user', content: 'Hi' }],
            };
        if (!useResponsesApi && shouldUseMaxCompletionTokensForOpenAI(activeProvider, firstModel.id)) {
          openAIRequestBody.max_completion_tokens = CONNECTIVITY_TEST_TOKEN_BUDGET;
        } else if (!useResponsesApi) {
          openAIRequestBody.max_tokens = CONNECTIVITY_TEST_TOKEN_BUDGET;
        }
        response = await window.electron.api.fetch({
          url: openaiUrl, method: 'POST', headers,
          body: JSON.stringify(openAIRequestBody),
        });
      }
      if (response.ok) {
        setTestResult({ success: true, message: i18nService.t('connectionSuccess') });
      } else {
        const data = response.data || {};
        const errorMessage = data.error?.message || data.message || `${i18nService.t('connectionFailed')}: ${response.status}`;
        if (typeof errorMessage === 'string' && errorMessage.toLowerCase().includes('model output limit was reached')) {
          setTestResult({ success: true, message: i18nService.t('connectionSuccess') });
          return;
        }
        setTestResult({ success: false, message: errorMessage });
      }
    } catch (err) {
      setTestResult({ success: false, message: err instanceof Error ? err.message : i18nService.t('connectionFailed') });
    } finally {
      setIsTesting(false);
    }
  };

  // Export
  const handleExport = async () => {
    setIsExporting(true);
    onError?.(null);
    try {
      const entries = await Promise.all(
        Object.entries(providers).map(async ([key, config]) => {
          const apiKey = await encryptWithPassword(config.apiKey, EXPORT_PASSWORD);
          return [key, { enabled: config.enabled, apiKey, baseUrl: config.baseUrl, apiFormat: getEffectiveApiFormat(key, config.apiFormat), codingPlanEnabled: (config as { codingPlanEnabled?: boolean }).codingPlanEnabled, models: config.models }] as const;
        })
      );
      const payload: ProvidersExportPayload = {
        type: EXPORT_FORMAT_TYPE, version: 2, exportedAt: new Date().toISOString(),
        encryption: { algorithm: 'AES-GCM', keySource: 'password', keyDerivation: 'PBKDF2' },
        providers: Object.fromEntries(entries),
      };
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${APP_ID}-providers-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (err) {
      console.error('Failed to export providers:', err);
      onError?.(i18nService.t('exportProvidersFailed') || 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  // Import
  const handleImportClick = () => importInputRef.current?.click();

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    onError?.(null);
    setIsImporting(true);
    try {
      const raw = await file.text();
      let payload: ProvidersImportPayload;
      try { payload = JSON.parse(raw); } catch { onError?.(i18nService.t('invalidProvidersFile') || 'Invalid file'); setIsImporting(false); return; }
      if (!payload || payload.type !== EXPORT_FORMAT_TYPE || !payload.providers) { onError?.(i18nService.t('invalidProvidersFile') || 'Invalid file'); setIsImporting(false); return; }

      const providerUpdates: Partial<ProvidersConfig> = {};
      let hadDecryptFailure = false;

      for (const providerKey of providerKeys) {
        const providerData = payload.providers[providerKey];
        if (!providerData) continue;
        let apiKey: string | undefined;
        if (typeof providerData.apiKey === 'string') {
          apiKey = providerData.apiKey;
        } else if (providerData.apiKey && typeof providerData.apiKey === 'object') {
          const apiKeyObj = providerData.apiKey as PasswordEncryptedPayload;
          if (apiKeyObj.salt) {
            try { apiKey = await decryptWithPassword(apiKeyObj, EXPORT_PASSWORD); } catch { hadDecryptFailure = true; }
          } else {
            try { apiKey = await decryptSecret(providerData.apiKey as EncryptedPayload); } catch { hadDecryptFailure = true; }
          }
        } else if (typeof providerData.apiKeyEncrypted === 'string' && typeof providerData.apiKeyIv === 'string') {
          try { apiKey = await decryptSecret({ encrypted: providerData.apiKeyEncrypted, iv: providerData.apiKeyIv }); } catch { hadDecryptFailure = true; }
        }
        providerUpdates[providerKey] = {
          enabled: typeof providerData.enabled === 'boolean' ? providerData.enabled : providers[providerKey]?.enabled ?? false,
          apiKey: apiKey ?? providers[providerKey]?.apiKey ?? '',
          baseUrl: typeof providerData.baseUrl === 'string' ? providerData.baseUrl : providers[providerKey]?.baseUrl ?? '',
          apiFormat: getEffectiveApiFormat(providerKey, providerData.apiFormat ?? providers[providerKey]?.apiFormat),
          codingPlanEnabled: typeof providerData.codingPlanEnabled === 'boolean' ? providerData.codingPlanEnabled : (providers[providerKey] as { codingPlanEnabled?: boolean } | undefined)?.codingPlanEnabled,
          models: providerData.models?.map(m => ({ ...m, supportsImage: m.supportsImage ?? false })) ?? providers[providerKey]?.models,
        };
      }
      if (Object.keys(providerUpdates).length === 0) { onError?.(i18nService.t('invalidProvidersFile') || 'Invalid file'); setIsImporting(false); return; }
      onProvidersChange({ ...providers, ...providerUpdates as ProvidersConfig });
      setTestResult(null);
      if (hadDecryptFailure) onNotice?.(i18nService.t('decryptProvidersPartial') || 'Some keys could not be decrypted');
    } catch (err) {
      console.error('Failed to import providers:', err);
      onError?.(i18nService.t('importProvidersFailed') || 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  const closeModelModal = () => {
    if (isModelModalExiting) return;
    setIsModelModalExiting(true);
  };

  // Model CRUD
  const handleAddModel = () => {
    setIsEditingModel(false);
    setEditingModelId(null);
    setNewModelName('');
    setNewModelId('');
    setNewModelSupportsImage(false);
    setModelFormError(null);
    setIsModelModalExiting(false);
    setShowModelModal(true);
  };

  const handleEditModel = (model: Model) => {
    setIsEditingModel(true);
    setEditingModelId(model.id);
    setNewModelName(model.name);
    setNewModelId(model.id);
    setNewModelSupportsImage(!!model.supportsImage);
    setModelFormError(null);
    setIsModelModalExiting(false);
    setShowModelModal(true);
  };

  const handleDeleteModel = (modelId: string) => {
    if (!currentProvider) return;
    const models = (currentProvider.models || []).filter(m => m.id !== modelId);
    updateProvider(activeProvider, { models });
  };

  const handleSaveModel = () => {
    if (activeProvider === 'ollama') {
      const id = newModelId.trim();
      if (!id) { setModelFormError(i18nService.t('ollamaModelNameRequired') || 'Model name is required'); return; }
      const name = newModelName.trim() || id;
      const currentModels = currentProvider?.models ?? [];
      const duplicate = currentModels.find(m => m.id === id && (!isEditingModel || m.id !== editingModelId));
      if (duplicate) { setModelFormError(i18nService.t('modelIdExists') || 'Model ID already exists'); return; }
      const newModel = { id, name, supportsImage: newModelSupportsImage };
      const updatedModels = isEditingModel && editingModelId
        ? currentModels.map(m => m.id === editingModelId ? newModel : m)
        : [...currentModels, newModel];
      updateProvider(activeProvider, { models: updatedModels });
      closeModelModal();
      return;
    }
    const name = newModelName.trim();
    const id = newModelId.trim();
    if (!name || !id) { setModelFormError(i18nService.t('modelNameAndIdRequired') || 'Name and ID required'); return; }
    const currentModels = currentProvider?.models ?? [];
    const duplicate = currentModels.find(m => m.id === id && (!isEditingModel || m.id !== editingModelId));
    if (duplicate) { setModelFormError(i18nService.t('modelIdExists') || 'Model ID already exists'); return; }
    const newModel = { id, name, supportsImage: newModelSupportsImage };
    const updatedModels = isEditingModel && editingModelId
      ? currentModels.map(m => m.id === editingModelId ? newModel : m)
      : [...currentModels, newModel];
    updateProvider(activeProvider, { models: updatedModels });
    closeModelModal();
  };

  const handleModelDialogKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); closeModelModal(); }
    if (e.key === 'Enter') { e.preventDefault(); handleSaveModel(); }
  };

  const canToggleProvider = (key: string) => {
    const config = providers[key];
    return config.enabled || !providerRequiresApiKey(key) || !!config.apiKey.trim();
  };

  return (
    <div className="flex h-full">
      {/* Left: Provider List */}
      <div className="w-[220px] shrink-0 flex flex-col overflow-y-auto border-r border-border bg-sidebar px-3 py-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-content">
            {i18nService.t('modelProviders')}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleImportClick}
              disabled={isImporting || isExporting}
              className="px-2 py-0.5 text-[10px] font-medium rounded-md border border-border text-content-secondary hover:bg-surface-hover disabled:opacity-50 transition-colors"
            >
              {i18nService.t('import') || 'Import'}
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={isImporting || isExporting}
              className="px-2 py-0.5 text-[10px] font-medium rounded-md border border-border text-content-secondary hover:bg-surface-hover disabled:opacity-50 transition-colors"
            >
              {i18nService.t('export') || 'Export'}
            </button>
          </div>
        </div>

        <input ref={importInputRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />

        <div className="border-t border-[#2A2C40] -mx-3 my-1" />

        <div className="space-y-1">
          {visibleProviderKeys.map((key) => {
            const config = providers[key];
            if (!config) return null;
            const meta = providerMeta[key as ProviderType];
            if (!meta) return null;
            const isActive = activeProvider === key;
            const canToggle = canToggleProvider(key);
            return (
              <div
                key={key}
                onClick={() => { onActiveProviderChange(key); setTestResult(null); }}
                className={`flex items-center h-9 px-2 rounded-lg cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-accent-bg border border-accent-border text-accent'
                    : 'hover:bg-surface-hover text-content'
                }`}
              >
                <div className="flex flex-1 items-center gap-2 min-w-0">
                  <span className="shrink-0 w-[18px] h-[18px] flex items-center justify-center">{meta.icon}</span>
                  <span className={`text-[12px] truncate ${isActive ? 'text-accent font-medium' : 'text-content-secondary'}`}>
                    {meta.label}
                  </span>
                </div>
                <div
                  title={!canToggle ? (i18nService.t('configureApiKey') || 'Configure API Key first') : undefined}
                  className={`relative w-7 h-4 rounded-full flex items-center transition-colors shrink-0 ${
                    config.enabled ? 'bg-accent' : 'bg-[#2A2C40]'
                  } ${canToggle ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
                  onClick={(e) => { e.stopPropagation(); if (canToggle) toggleProviderEnabled(key); }}
                >
                  <div className={`w-3 h-3 rounded-full shadow-sm transform transition-transform ${
                    config.enabled ? 'translate-x-3.5 bg-white' : 'translate-x-0.5 bg-[#5C5E76]'
                  }`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Config Panel */}
      {currentProvider && (
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden pt-5 px-5 pb-4">
          {/* RP Header - left-aligned */}
          <div className="flex items-center gap-2 shrink-0 h-8">
            <span className="w-4 h-4 flex items-center justify-center">
              {providerMeta[activeProvider as ProviderType]?.icon}
            </span>
            <h3 className="text-[13px] font-semibold text-content">
              {providerMeta[activeProvider as ProviderType]?.label ?? activeProvider}
            </h3>
            <span className={`px-2 py-0.5 rounded-[5px] text-[10px] font-medium ${
              currentProvider.enabled
                ? 'bg-[rgba(22,163,74,0.13)] text-[#4ADE80]'
                : 'bg-[rgba(239,68,68,0.1)] text-[#ef4444]'
            }`}>
              {currentProvider.enabled ? (i18nService.t('enabled') || '已启用') : (i18nService.t('disabled') || '未启用')}
            </span>
          </div>

          {/* rpDivider */}
          <div className="border-t border-[#2A2E3E] my-3 shrink-0" />

          {/* 可滚动内容区 */}
          <div className="flex-1 overflow-y-auto space-y-4 min-h-0">

          {/* API Key */}
          {providerRequiresApiKey(activeProvider) && (
            <div>
              <label className="block text-[11px] font-medium text-content-secondary mb-1.5">API Key</label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={currentProvider.apiKey}
                  onChange={(e) => updateProvider(activeProvider, { apiKey: e.target.value })}
                  className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 pr-9 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent"
                  placeholder="sk-..."
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-content-tertiary hover:text-content-secondary"
                >
                  {showApiKey ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Base URL */}
          <div>
            <label className="block text-[11px] font-medium text-content-secondary mb-1.5">Base URL</label>
            <input
              type="text"
              value={currentProvider.codingPlanEnabled
                ? (activeProvider === 'zhipu'
                    ? (getEffectiveApiFormat(activeProvider, currentProvider.apiFormat) === 'anthropic'
                        ? 'https://open.bigmodel.cn/api/anthropic'
                        : 'https://open.bigmodel.cn/api/coding/paas/v4')
                    : activeProvider === 'qwen'
                        ? (getEffectiveApiFormat(activeProvider, currentProvider.apiFormat) === 'anthropic'
                            ? 'https://coding.dashscope.aliyuncs.com/apps/anthropic'
                            : 'https://coding.dashscope.aliyuncs.com/v1')
                        : activeProvider === 'volcengine'
                            ? (getEffectiveApiFormat(activeProvider, currentProvider.apiFormat) === 'anthropic'
                                ? 'https://ark.cn-beijing.volces.com/api/v3/anthropic'
                                : 'https://ark.cn-beijing.volces.com/api/v3')
                            : activeProvider === 'moonshot'
                                ? (getEffectiveApiFormat(activeProvider, currentProvider.apiFormat) === 'anthropic'
                                    ? 'https://api.kimi.com/coding'
                                    : 'https://api.kimi.com/coding/v1')
                                : currentProvider.baseUrl)
                : currentProvider.baseUrl}
              onChange={(e) => updateProvider(activeProvider, { baseUrl: e.target.value })}
              disabled={currentProvider.codingPlanEnabled && (activeProvider === 'zhipu' || activeProvider === 'qwen' || activeProvider === 'volcengine' || activeProvider === 'moonshot')}
              className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder={i18nService.t('baseUrlPlaceholder') || 'https://api.example.com'}
            />
            {currentProvider.codingPlanEnabled && (activeProvider === 'zhipu' || activeProvider === 'qwen' || activeProvider === 'volcengine' || activeProvider === 'moonshot') && (
              <p className="mt-1 text-[11px] text-content-tertiary">
                {i18nService.t('codingPlanEndpointHint') || 'Coding Plan 模式已自动切换 API 端点'}
              </p>
            )}
          </div>

          {/* API Format */}
          {shouldShowApiFormatSelector(activeProvider) && (
            <div>
              <label className="block text-[11px] font-medium text-content-secondary mb-1.5">
                {i18nService.t('apiFormat') || 'API Format'}
              </label>
              <div className="flex items-center gap-4">
                {(['anthropic', 'openai'] as const).map((fmt) => (
                  <label key={fmt} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={`${activeProvider}-apiFormat`}
                      value={fmt}
                      checked={getEffectiveApiFormat(activeProvider, currentProvider.apiFormat) === fmt}
                      onChange={() => handleApiFormatChange(activeProvider, fmt)}
                      className="h-3.5 w-3.5 accent-[var(--t-accent)]"
                    />
                    <span className="text-xs text-content">
                      {fmt === 'anthropic' ? (i18nService.t('apiFormatNative') || 'Anthropic') : (i18nService.t('apiFormatOpenAI') || 'OpenAI')}
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-content-tertiary">
                {i18nService.t('apiFormatHint') || 'Select the API protocol format'}
              </p>
            </div>
          )}

          {/* Coding Plan Toggle (zhipu, qwen & volcengine) */}
          {(activeProvider === 'zhipu' || activeProvider === 'qwen' || activeProvider === 'volcengine' || activeProvider === 'moonshot') && (
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!currentProvider.codingPlanEnabled}
                  onChange={(e) => updateProvider(activeProvider, { codingPlanEnabled: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[var(--t-accent)]"
                />
                <span className="text-xs text-content">
                  {activeProvider === 'zhipu' ? 'GLM Coding Plan' : activeProvider === 'volcengine' ? 'Volcengine Coding Plan' : activeProvider === 'moonshot' ? 'Moonshot Coding Plan' : 'Qwen Coding Plan'}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[rgba(99,102,241,0.15)] text-[#818CF8]">
                  Beta
                </span>
              </label>
              <p className="mt-1 text-[11px] text-content-tertiary">
                {activeProvider === 'zhipu'
                  ? (i18nService.t('zhipuCodingPlanHint') || '启用后将使用智谱 GLM Coding Plan 专用端点')
                  : activeProvider === 'volcengine'
                    ? (i18nService.t('volcengineCodingPlanHint') || '启用后将使用火山引擎 Coding Plan 专用端点')
                    : activeProvider === 'moonshot'
                      ? (i18nService.t('moonshotCodingPlanHint') || '启用后将使用 Moonshot Coding Plan 专用端点')
                      : (i18nService.t('qwenCodingPlanHint') || '启用后将使用百炼 Qwen Coding Plan 专用端点')}
              </p>
            </div>
          )}

          {/* Test Connection */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || (providerRequiresApiKey(activeProvider) && !currentProvider.apiKey)}
              className="inline-flex items-center gap-1.5 px-4 h-[34px] text-[13px] rounded-[8px] border border-[#2A2C40] bg-[#1C1E2C] text-[#8E90A6] hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity active:scale-[0.98]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8E90A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              {isTesting ? (i18nService.t('testing') || 'Testing...') : (i18nService.t('testConnection') || 'Test Connection')}
            </button>
            {testResult && (
              testResult.success ? (
                <div className="inline-flex items-center gap-1.5 px-3 h-[34px] rounded-[8px] border border-[#16A34A30] bg-[#16A34A14] text-xs text-[#4ADE80]">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                  </svg>
                  <span className="truncate max-w-[200px]">{testResult.message}</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 h-[34px] rounded-[8px] border border-[#EF444430] bg-[#EF444414] text-xs text-[#ef4444]">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                  </svg>
                  <span className="truncate max-w-[200px]">{testResult.message}</span>
                </div>
              )
            )}
          </div>

          {/* Models */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-medium text-content-secondary">
                {i18nService.t('availableModels') || 'Models'}
              </h3>
              <button type="button" onClick={handleAddModel} className="text-xs text-accent hover:text-accent-light transition-colors">
                + {i18nService.t('addModel') || 'Add Model'}
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {(currentProvider.models || []).map((model) => (
                <div key={model.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface-inset text-xs group hover:border-accent border border-transparent transition-colors">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] shrink-0" />
                    <span className="text-content font-medium truncate">{model.name}</span>
                    <span className="text-content-tertiary text-[10px] px-1.5 py-0.5 bg-surface-hover rounded-md shrink-0">{model.id}</span>
                    {model.supportsImage && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-accent-bg text-accent shrink-0">
                        {i18nService.t('imageInput') || 'Image'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button type="button" onClick={() => handleEditModel(model)} className="p-0.5 text-content-tertiary hover:text-accent">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                    </button>
                    <button type="button" onClick={() => handleDeleteModel(model.id)} className="p-0.5 text-content-tertiary hover:text-[#ef4444]">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                    </button>
                  </div>
                </div>
              ))}
              {(!currentProvider.models || currentProvider.models.length === 0) && (
                <div className="text-xs text-content-tertiary text-center py-4">
                  {i18nService.t('noModels') || 'No models configured'}
                </div>
              )}
            </div>
          </div>

          </div>

          {/* 底部按钮区 */}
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
                onClick={() => void onSave()}
                disabled={isSaving}
                className="w-20 h-[34px] rounded-lg border border-accent-border bg-accent-bg text-[13px] text-accent font-medium disabled:opacity-50 hover:opacity-90 transition-opacity active:scale-[0.98]"
              >
                {isSaving ? (i18nService.t('saving') || '保存中') : (i18nService.t('save') || '保存')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Model CRUD Modal */}
      {showModelModal && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 px-4"
          onClick={closeModelModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleModelDialogKeyDown}
            className={`w-full max-w-md rounded-2xl bg-base border border-border shadow-modal p-5 ${isModelModalExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
            onAnimationEnd={() => {
              if (isModelModalExiting) { setShowModelModal(false); setIsModelModalExiting(false); }
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold text-content">
                {isEditingModel ? (i18nService.t('editModel') || 'Edit Model') : (i18nService.t('addNewModel') || 'Add Model')}
              </h4>
              <button type="button" onClick={closeModelModal} className="p-1 text-content-secondary hover:text-content hover:bg-surface-hover rounded-md">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>

            {modelFormError && (
              <p className="mb-3 text-xs text-[#ef4444]">{modelFormError}</p>
            )}

            <div className="space-y-3">
              {activeProvider === 'ollama' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-content-secondary mb-1">
                      {i18nService.t('ollamaModelName') || 'Model Name'}
                    </label>
                    <input
                      autoFocus
                      type="text"
                      value={newModelId}
                      onChange={(e) => { setNewModelId(e.target.value); setModelFormError(null); }}
                      className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent"
                      placeholder={i18nService.t('ollamaModelNamePlaceholder') || 'qwen3:8b'}
                    />
                    <p className="mt-1 text-[10px] text-content-tertiary">
                      {i18nService.t('ollamaModelNameHint') || 'Enter the name of a model installed in Ollama, e.g. qwen3:8b, lfm2:latest'}
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-content-secondary mb-1">
                      {i18nService.t('ollamaDisplayName') || 'Display Name (optional)'}
                    </label>
                    <input
                      type="text"
                      value={newModelName}
                      onChange={(e) => { setNewModelName(e.target.value); setModelFormError(null); }}
                      className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent"
                      placeholder={i18nService.t('ollamaDisplayNamePlaceholder') || 'My Qwen3 Model'}
                    />
                    <p className="mt-1 text-[10px] text-content-tertiary">
                      {i18nService.t('ollamaDisplayNameHint') || 'Custom name shown in the model list. Leave empty to use the model name.'}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-content-secondary mb-1">
                      {i18nService.t('modelName') || 'Model Name'}
                    </label>
                    <input
                      autoFocus
                      type="text"
                      value={newModelName}
                      onChange={(e) => { setNewModelName(e.target.value); setModelFormError(null); }}
                      className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent"
                      placeholder="GPT-4"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-content-secondary mb-1">
                      {i18nService.t('modelId') || 'Model ID'}
                    </label>
                    <input
                      type="text"
                      value={newModelId}
                      onChange={(e) => { setNewModelId(e.target.value); setModelFormError(null); }}
                      className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent"
                      placeholder="gpt-4"
                    />
                  </div>
                </>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newModelSupportsImage}
                  onChange={(e) => setNewModelSupportsImage(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--t-accent)] rounded"
                />
                <span className="text-xs text-content-secondary">
                  {i18nService.t('supportsImageInput') || 'Supports image input'}
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={closeModelModal}
                className="px-3 py-1.5 text-xs text-content font-medium rounded-lg border border-border hover:bg-surface-hover transition-colors"
              >
                {i18nService.t('cancel') || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveModel}
                className="px-3 py-1.5 text-xs text-white font-medium bg-accent hover:bg-accent-hover rounded-lg transition-colors active:scale-[0.98]"
              >
                {i18nService.t('save') || 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsModel;

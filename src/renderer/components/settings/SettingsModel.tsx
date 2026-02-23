import React, { useState, useRef, useMemo } from 'react';
import { i18nService } from '../../services/i18n';
import { encryptWithPassword, decryptWithPassword, decryptSecret, type EncryptedPayload, type PasswordEncryptedPayload } from '../../services/encryption';
import { APP_ID, EXPORT_FORMAT_TYPE, EXPORT_PASSWORD } from '../../constants/app';
import { type AppConfig, getVisibleProviders } from '../../config';

type ProvidersConfig = NonNullable<AppConfig['providers']>;
type ProviderConfig = ProvidersConfig[string];
type Model = NonNullable<ProviderConfig['models']>[number];

const providerKeys = [
  'openai', 'gemini', 'anthropic', 'deepseek', 'moonshot',
  'zhipu', 'minimax', 'qwen', 'openrouter', 'ollama',
] as const;

type ProviderType = (typeof providerKeys)[number];

const providerMeta: Record<ProviderType, { label: string; icon: React.ReactNode }> = {
  openai: {
    label: 'OpenAI',
    icon: <svg fill="currentColor" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M21.55 10.004a5.416 5.416 0 00-.478-4.501c-1.217-2.09-3.662-3.166-6.05-2.66A5.59 5.59 0 0010.831 1C8.39.995 6.224 2.546 5.473 4.838A5.553 5.553 0 001.76 7.496a5.487 5.487 0 00.691 6.5 5.416 5.416 0 00.477 4.502c1.217 2.09 3.662 3.165 6.05 2.66A5.586 5.586 0 0013.168 23c2.443.006 4.61-1.546 5.361-3.84a5.553 5.553 0 003.715-2.66 5.488 5.488 0 00-.693-6.497v.001zm-8.381 11.558a4.199 4.199 0 01-2.675-.954c.034-.018.093-.05.132-.074l4.44-2.53a.71.71 0 00.364-.623v-6.176l1.877 1.069c.02.01.033.029.036.05v5.115c-.003 2.274-1.87 4.118-4.174 4.123zM4.192 17.78a4.059 4.059 0 01-.498-2.763c.032.02.09.055.131.078l4.44 2.53c.225.13.504.13.73 0l5.42-3.088v2.138a.068.068 0 01-.027.057L9.9 19.288c-1.999 1.136-4.552.46-5.707-1.51h-.001zM3.023 8.216A4.15 4.15 0 015.198 6.41l-.002.151v5.06a.711.711 0 00.364.624l5.42 3.087-1.876 1.07a.067.067 0 01-.063.005l-4.489-2.559c-1.995-1.14-2.679-3.658-1.53-5.63h.001zm15.417 3.54l-5.42-3.088L14.896 7.6a.067.067 0 01.063-.006l4.489 2.557c1.998 1.14 2.683 3.662 1.529 5.633a4.163 4.163 0 01-2.174 1.807V12.38a.71.71 0 00-.363-.623zm1.867-2.773a6.04 6.04 0 00-.132-.078l-4.44-2.53a.731.731 0 00-.729 0l-5.42 3.088V7.325a.068.068 0 01.027-.057L14.1 4.713c2-1.137 4.555-.46 5.707 1.513.487.833.664 1.809.499 2.757h.001zm-11.741 3.81l-1.877-1.068a.065.065 0 01-.036-.051V6.559c.001-2.277 1.873-4.122 4.181-4.12.976 0 1.92.338 2.671.954-.034.018-.092.05-.131.073l-4.44 2.53a.71.71 0 00-.365.623l-.003 6.173v.002zm1.02-2.168L12 9.25l2.414 1.375v2.75L12 14.75l-2.415-1.375v-2.75z" /></svg>,
  },
  gemini: {
    label: 'Gemini',
    icon: <svg height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="#3186FF" /></svg>,
  },
  anthropic: {
    label: 'Anthropic',
    icon: <svg height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M13.827 3.52h3.603L24 20.48h-3.603l-6.57-16.96zm-7.258 0h3.767L16.906 20.48h-3.674l-1.343-3.461H5.017l-1.344 3.46H0l6.569-16.96zm2.327 5.295L6.27 14.71h5.252l-2.626-5.894z" fill="#D97757" /></svg>,
  },
  deepseek: {
    label: 'DeepSeek',
    icon: <svg height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588z" fill="#4D6BFE" /></svg>,
  },
  moonshot: {
    label: 'Moonshot',
    icon: <svg height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M21.846 0a1.923 1.923 0 110 3.846H20.15a.226.226 0 01-.227-.226V1.923C19.923.861 20.784 0 21.846 0z" fill="#1783FF" /><path d="M11.065 11.199l7.257-7.2c.137-.136.06-.41-.116-.41H14.3a.164.164 0 00-.117.051l-7.82 7.756c-.122.12-.302.013-.302-.179V3.82c0-.127-.083-.23-.185-.23H3.186c-.103 0-.186.103-.186.23V19.77c0 .128.083.23.186.23h2.69c.103 0 .186-.102.186-.23v-3.25c0-.069.025-.135.069-.178l2.424-2.406a.158.158 0 01.205-.023l6.484 4.772a7.677 7.677 0 003.453 1.283c.108.012.2-.095.2-.23v-3.06c0-.117-.07-.212-.164-.227a5.028 5.028 0 01-2.027-.807l-5.613-4.064c-.117-.078-.132-.279-.028-.381z" fill="currentColor" /></svg>,
  },
  zhipu: {
    label: 'Zhipu',
    icon: <svg height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M9.671 5.365a1.697 1.697 0 011.099 2.132l-.071.172-.016.04-.018.054c-.07.16-.104.32-.104.498-.035.71.47 1.279 1.186 1.314h.366c1.309.053 2.338 1.173 2.286 2.523-.052 1.332-1.152 2.38-2.478 2.327h-.174c-.715.018-1.274.64-1.239 1.368 0 .124.018.23.053.337.209.373.54.658.96.8.75.23 1.517-.125 1.9-.782l.018-.035c.402-.64 1.17-.96 1.92-.711.854.284 1.378 1.226 1.099 2.167a1.661 1.661 0 01-2.077 1.102 1.711 1.711 0 01-.907-.711l-.017-.035c-.2-.323-.463-.58-.851-.711l-.056-.018a1.646 1.646 0 00-1.954.746 1.66 1.66 0 01-1.065.764 1.677 1.677 0 01-1.989-1.279c-.209-.906.332-1.83 1.257-2.043a1.51 1.51 0 01.296-.035h.018c.68-.071 1.151-.622 1.116-1.333a1.307 1.307 0 00-.227-.693 2.515 2.515 0 01-.366-1.403 2.39 2.39 0 01.366-1.208c.14-.195.21-.444.227-.693.018-.71-.506-1.261-1.186-1.332l-.07-.018a1.43 1.43 0 01-.299-.07l-.05-.019a1.7 1.7 0 01-1.047-2.114 1.68 1.68 0 012.094-1.101z" fill="#3859FF" fillRule="nonzero" /></svg>,
  },
  minimax: {
    label: 'MiniMax',
    icon: <svg height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="lobe-icons-minimax-fill-sm" x1="0%" x2="100.182%" y1="50.057%" y2="50.057%"><stop offset="0%" stopColor="#E2167E" /><stop offset="100%" stopColor="#FE603C" /></linearGradient></defs><path d="M16.278 2c1.156 0 2.093.927 2.093 2.07v12.501a.74.74 0 00.744.709.74.74 0 00.743-.709V9.099a2.06 2.06 0 012.071-2.049A2.06 2.06 0 0124 9.1v6.561a.649.649 0 01-.652.645.649.649 0 01-.653-.645V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v7.472a2.037 2.037 0 01-2.048 2.026 2.037 2.037 0 01-2.048-2.026v-12.5a.785.785 0 00-.788-.753.785.785 0 00-.789.752l-.001 15.904A2.037 2.037 0 0113.441 22a2.037 2.037 0 01-2.048-2.026V18.04c0-.356.292-.645.652-.645.36 0 .652.289.652.645v1.934c0 .263.142.506.372.638.23.131.514.131.744 0a.734.734 0 00.372-.638V4.07c0-1.143.937-2.07 2.093-2.07zm-5.674 0c1.156 0 2.093.927 2.093 2.07v11.523a.648.648 0 01-.652.645.648.648 0 01-.652-.645V4.07a.785.785 0 00-.789-.78.785.785 0 00-.789.78v14.013a2.06 2.06 0 01-2.07 2.048 2.06 2.06 0 01-2.071-2.048V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v3.8a2.06 2.06 0 01-2.071 2.049A2.06 2.06 0 010 12.9v-1.378c0-.357.292-.646.652-.646.36 0 .653.29.653.646V12.9c0 .418.343.757.766.757s.766-.339.766-.757V9.099a2.06 2.06 0 012.07-2.048 2.06 2.06 0 012.071 2.048v8.984c0 .419.343.758.767.758.423 0 .766-.339.766-.758V4.07c0-1.143.937-2.07 2.093-2.07z" fill="url(#lobe-icons-minimax-fill-sm)" fillRule="nonzero" /></svg>,
  },
  qwen: {
    label: 'Qwen',
    icon: <svg height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="lobe-icons-qwen-fill-sm" x1="0%" x2="100%" y1="0%" y2="0%"><stop offset="0%" stopColor="#6336E7" stopOpacity=".84" /><stop offset="100%" stopColor="#6F69F7" stopOpacity=".84" /></linearGradient></defs><path d="M12.604 1.34c.393.69.784 1.382 1.174 2.075a.18.18 0 00.157.091h5.552c.174 0 .322.11.446.327l1.454 2.57c.19.337.24.478.024.837-.26.43-.513.864-.76 1.3l-.367.658c-.106.196-.223.28-.04.512l2.652 4.637c.172.301.111.494-.043.77-.437.785-.882 1.564-1.335 2.34-.159.272-.352.375-.68.37-.777-.016-1.552-.01-2.327.016a.099.099 0 00-.081.05 575.097 575.097 0 01-2.705 4.74c-.169.293-.38.363-.725.364-.997.003-2.002.004-3.017.002a.537.537 0 01-.465-.271l-1.335-2.323a.09.09 0 00-.083-.049H4.982c-.285.03-.553-.001-.805-.092l-1.603-2.77a.543.543 0 01-.002-.54l1.207-2.12a.198.198 0 000-.197 550.951 550.951 0 01-1.875-3.272l-.79-1.395c-.16-.31-.173-.496.095-.965.465-.813.927-1.625 1.387-2.436.132-.234.304-.334.584-.335a338.3 338.3 0 012.589-.001.124.124 0 00.107-.063l2.806-4.895a.488.488 0 01.422-.246c.524-.001 1.053 0 1.583-.006L11.704 1c.341-.003.724.032.9.34z" fill="url(#lobe-icons-qwen-fill-sm)" fillRule="nonzero" /></svg>,
  },
  openrouter: {
    label: 'OpenRouter',
    icon: <svg fill="currentColor" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M16.804 1.957l7.22 4.105v.087L16.73 10.21l.017-2.117-.821-.03c-1.059-.028-1.611.002-2.268.11-1.064.175-2.038.577-3.147 1.352L8.345 11.03c-.284.195-.495.336-.68.455l-.515.322-.397.234.385.23.53.338c.476.314 1.17.796 2.701 1.866 1.11.775 2.083 1.177 3.147 1.352l.3.045c.694.091 1.375.094 2.825.033l.022-2.159 7.22 4.105v.087L16.589 22l.014-1.862-.635.022c-1.386.042-2.137.002-3.138-.162-1.694-.28-3.26-.926-4.881-2.059l-2.158-1.5a21.997 21.997 0 00-.755-.498l-.467-.28a55.927 55.927 0 00-.76-.43C2.908 14.73.563 14.116 0 14.116V9.888l.14.004c.564-.007 2.91-.622 3.809-1.124l1.016-.58.438-.274c.428-.28 1.072-.726 2.686-1.853 1.621-1.133 3.186-1.78 4.881-2.059 1.152-.19 1.974-.213 3.814-.138l.02-1.907z" /></svg>,
  },
  ollama: {
    label: 'Ollama',
    icon: <svg fill="currentColor" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M7.905 1.09c.216.085.411.225.588.41.295.306.544.744.734 1.263.191.522.315 1.1.362 1.68a5.054 5.054 0 012.049-.636l.051-.004c.87-.07 1.73.087 2.48.474.101.053.2.11.297.17.05-.569.172-1.134.36-1.644.19-.52.439-.957.733-1.264a1.67 1.67 0 01.589-.41c.257-.1.53-.118.796-.042.401.114.745.368 1.016.737.248.337.434.769.561 1.287.23.934.27 2.163.115 3.645l.053.04.026.019c.757.576 1.284 1.397 1.563 2.35.435 1.487.216 3.155-.534 4.088l-.018.021.002.003c.417.762.67 1.567.724 2.4l.002.03c.064 1.065-.2 2.137-.814 3.19l-.007.01.01.024c.472 1.157.62 2.322.438 3.486l-.006.039a.651.651 0 01-.747.536.648.648 0 01-.54-.742c.167-1.033.01-2.069-.48-3.123a.643.643 0 01.04-.617l.004-.006c.604-.924.854-1.83.8-2.72-.046-.779-.325-1.544-.8-2.273a.644.644 0 01.18-.886l.009-.006c.243-.159.467-.565.58-1.12a4.229 4.229 0 00-.095-1.974c-.205-.7-.58-1.284-1.105-1.683-.595-.454-1.383-.673-2.38-.61a.653.653 0 01-.632-.371c-.314-.665-.772-1.141-1.343-1.436a3.288 3.288 0 00-1.772-.332c-1.245.099-2.343.801-2.67 1.686a.652.652 0 01-.61.425c-1.067.002-1.893.252-2.497.703-.522.39-.878.935-1.066 1.588a4.07 4.07 0 00-.068 1.886c.112.558.331 1.02.582 1.269l.008.007c.212.207.257.53.109.785-.36.622-.629 1.549-.673 2.44-.05 1.018.186 1.902.719 2.536l.016.019a.643.643 0 01.095.69c-.576 1.236-.753 2.252-.562 3.052a.652.652 0 01-1.269.298c-.243-1.018-.078-2.184.473-3.498l.014-.035-.008-.012a4.339 4.339 0 01-.598-1.309l-.005-.019a5.764 5.764 0 01-.177-1.785c.044-.91.278-1.842.622-2.59l.012-.026-.002-.002c-.293-.418-.51-.953-.63-1.545l-.005-.024a5.352 5.352 0 01.093-2.49c.262-.915.777-1.701 1.536-2.269.06-.045.123-.09.186-.132-.159-1.493-.119-2.73.112-3.67.127-.518.314-.95.562-1.287.27-.368.614-.622 1.015-.737.266-.076.54-.059.797.042z" /></svg>,
  },
};

const providerSwitchableDefaultBaseUrls: Partial<Record<ProviderType, { anthropic: string; openai: string }>> = {
  deepseek: { anthropic: 'https://api.deepseek.com/anthropic', openai: 'https://api.deepseek.com' },
  moonshot: { anthropic: 'https://api.moonshot.cn/anthropic', openai: 'https://api.moonshot.cn/v1' },
  zhipu: { anthropic: 'https://open.bigmodel.cn/api/anthropic', openai: 'https://open.bigmodel.cn/api/paas/v4/chat/completions' },
  minimax: { anthropic: 'https://api.minimaxi.com/anthropic', openai: 'https://api.minimaxi.com/v1' },
  qwen: { anthropic: 'https://dashscope.aliyuncs.com/apps/anthropic', openai: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  openrouter: { anthropic: 'https://openrouter.ai/api', openai: 'https://openrouter.ai/api/v1' },
  ollama: { anthropic: 'http://localhost:11434', openai: 'http://localhost:11434/v1' },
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
  if (normalized.endsWith('/v1')) return `${normalized}/chat/completions`;
  return `${normalized}/v1/chat/completions`;
};

// Import/Export types
interface ProviderExportEntry {
  enabled: boolean;
  apiKey: PasswordEncryptedPayload;
  baseUrl: string;
  apiFormat?: 'anthropic' | 'openai';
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
}

const SettingsModel: React.FC<SettingsModelProps> = ({
  providers, onProvidersChange, activeProvider, onActiveProviderChange,
  onError, onNotice,
}) => {
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Model CRUD modal state
  const [showModelModal, setShowModelModal] = useState(false);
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
      const normalizedBaseUrl = providerConfig.baseUrl.replace(/\/+$/, '');
      const useAnthropicFormat = getEffectiveApiFormat(activeProvider, providerConfig.apiFormat) === 'anthropic';
      if (useAnthropicFormat) {
        const anthropicUrl = normalizedBaseUrl.endsWith('/v1')
          ? `${normalizedBaseUrl}/messages`
          : `${normalizedBaseUrl}/v1/messages`;
        response = await window.electron.api.fetch({
          url: anthropicUrl, method: 'POST',
          headers: { 'x-api-key': providerConfig.apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: firstModel.id, max_tokens: 1, messages: [{ role: 'user', content: 'Hi' }] }),
        });
      } else {
        const openaiUrl = buildOpenAICompatibleChatCompletionsUrl(normalizedBaseUrl, activeProvider);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (providerConfig.apiKey) headers.Authorization = `Bearer ${providerConfig.apiKey}`;
        response = await window.electron.api.fetch({
          url: openaiUrl, method: 'POST', headers,
          body: JSON.stringify({ model: firstModel.id, max_tokens: 1, messages: [{ role: 'user', content: 'Hi' }] }),
        });
      }
      if (response.ok) {
        setTestResult({ success: true, message: i18nService.t('connectionSuccess') });
      } else {
        const data = response.data || {};
        setTestResult({ success: false, message: data.error?.message || data.message || `${i18nService.t('connectionFailed')}: ${response.status}` });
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
          return [key, { enabled: config.enabled, apiKey, baseUrl: config.baseUrl, apiFormat: getEffectiveApiFormat(key, config.apiFormat), models: config.models }] as const;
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

  // Model CRUD
  const handleAddModel = () => {
    setIsEditingModel(false);
    setEditingModelId(null);
    setNewModelName('');
    setNewModelId('');
    setNewModelSupportsImage(false);
    setModelFormError(null);
    setShowModelModal(true);
  };

  const handleEditModel = (model: Model) => {
    setIsEditingModel(true);
    setEditingModelId(model.id);
    setNewModelName(model.name);
    setNewModelId(model.id);
    setNewModelSupportsImage(!!model.supportsImage);
    setModelFormError(null);
    setShowModelModal(true);
  };

  const handleDeleteModel = (modelId: string) => {
    if (!currentProvider) return;
    const models = (currentProvider.models || []).filter(m => m.id !== modelId);
    updateProvider(activeProvider, { models });
  };

  const handleSaveModel = () => {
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
    setShowModelModal(false);
  };

  const handleModelDialogKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); setShowModelModal(false); }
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
        <div className="flex-1 min-w-0 space-y-4 overflow-y-auto p-5">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center">
                {providerMeta[activeProvider as ProviderType]?.icon}
              </span>
              <h3 className="text-sm font-semibold text-content">
                {providerMeta[activeProvider as ProviderType]?.label ?? activeProvider}
              </h3>
            </div>
            <div className={`px-2 py-0.5 rounded-md text-xs font-medium ${
              currentProvider.enabled
                ? 'bg-[rgba(34,197,94,0.1)] text-[#22c55e]'
                : 'bg-[rgba(239,68,68,0.1)] text-[#ef4444]'
            }`}>
              {currentProvider.enabled ? (i18nService.t('enabled') || 'Enabled') : (i18nService.t('disabled') || 'Disabled')}
            </div>
          </div>

          {/* API Key */}
          {providerRequiresApiKey(activeProvider) && (
            <div>
              <label className="block text-[11px] font-medium text-content-secondary mb-1.5">API Key</label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={currentProvider.apiKey}
                  onChange={(e) => updateProvider(activeProvider, { apiKey: e.target.value })}
                  className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 pr-9 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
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
              value={currentProvider.baseUrl}
              onChange={(e) => updateProvider(activeProvider, { baseUrl: e.target.value })}
              className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
              placeholder={i18nService.t('baseUrlPlaceholder') || 'https://api.example.com'}
            />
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

          {/* Test Connection */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || (providerRequiresApiKey(activeProvider) && !currentProvider.apiKey)}
              className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border border-border text-content hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors active:scale-[0.98]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-1.5"><path d="M2 20h.01" /><path d="M7 20v-4" /><path d="M12 20v-8" /><path d="M17 20V8" /><path d="M22 4v16" /></svg>
              {isTesting ? (i18nService.t('testing') || 'Testing...') : (i18nService.t('testConnection') || 'Test Connection')}
            </button>
            {testResult && (
              <div className={`flex items-center gap-1 text-xs ${testResult.success ? 'text-[#22c55e]' : 'text-[#ef4444]'}`}>
                {testResult.success ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
                )}
                <span className="truncate max-w-[200px]">{testResult.message}</span>
              </div>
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
      )}

      {/* Model CRUD Modal */}
      {showModelModal && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 px-4"
          onClick={() => setShowModelModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleModelDialogKeyDown}
            className="w-full max-w-md rounded-2xl bg-base border border-border shadow-modal p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold text-content">
                {isEditingModel ? (i18nService.t('editModel') || 'Edit Model') : (i18nService.t('addNewModel') || 'Add Model')}
              </h4>
              <button type="button" onClick={() => setShowModelModal(false)} className="p-1 text-content-secondary hover:text-content hover:bg-surface-hover rounded-md">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>

            {modelFormError && (
              <p className="mb-3 text-xs text-[#ef4444]">{modelFormError}</p>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-content-secondary mb-1">
                  {i18nService.t('modelName') || 'Model Name'}
                </label>
                <input
                  autoFocus
                  type="text"
                  value={newModelName}
                  onChange={(e) => { setNewModelName(e.target.value); setModelFormError(null); }}
                  className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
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
                  className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
                  placeholder="gpt-4"
                />
              </div>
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
                onClick={() => setShowModelModal(false)}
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

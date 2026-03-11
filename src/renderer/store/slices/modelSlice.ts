import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { defaultConfig } from '../../config';

export interface Model {
  id: string;
  name: string;
  provider?: string; // 模型所属的提供商
  providerKey?: string; // 提供商原始 key（小写，用于消歧义同 id 不同提供商的模型）
  supportsImage?: boolean;
}

// 生成模型唯一标识 key（providerKey::id），用于区分同 id 不同提供商的模型
export function getModelIdentityKey(model: Model): string {
  return model.providerKey ? `${model.providerKey}::${model.id}` : model.id;
}

// 比较两个 model 是否为同一身份（同时匹配 id 和 providerKey，兼容无 providerKey 的旧数据）
export function isSameModelIdentity(a: Model, b: Model): boolean {
  if (a.id !== b.id) return false;
  // 如果双方都有 providerKey，则必须相同
  if (a.providerKey && b.providerKey) return a.providerKey === b.providerKey;
  // 兼容旧数据：其中一方无 providerKey，仅靠 id 匹配
  return true;
}

// 从 providers 配置中构建初始可用模型列表
function buildInitialModels(): Model[] {
  const models: Model[] = [];
  if (defaultConfig.providers) {
    Object.entries(defaultConfig.providers).forEach(([providerName, config]) => {
      if (config.enabled && config.models) {
        config.models.forEach(model => {
          models.push({
            id: model.id,
            name: model.name,
            provider: providerName.charAt(0).toUpperCase() + providerName.slice(1),
            providerKey: providerName,
            supportsImage: model.supportsImage ?? false,
          });
        });
      }
    });
  }
  return models.length > 0 ? models : defaultConfig.model.availableModels;
}

// 初始可用模型列表（会在运行时更新）
export let availableModels: Model[] = buildInitialModels();

interface ModelState {
  selectedModel: Model;
  availableModels: Model[];
}

const defaultModelRef: Model = { id: defaultConfig.model.defaultModel, name: '', providerKey: defaultConfig.model.defaultModelProvider };

const initialState: ModelState = {
  // 使用 config 中的默认模型（优先匹配 providerKey + id）
  selectedModel: availableModels.find(model => isSameModelIdentity(model, defaultModelRef)) || availableModels[0],
  availableModels: availableModels,
};

const modelSlice = createSlice({
  name: 'model',
  initialState,
  reducers: {
    setSelectedModel: (state, action: PayloadAction<Model>) => {
      state.selectedModel = action.payload;
    },
    setAvailableModels: (state, action: PayloadAction<Model[]>) => {
      state.availableModels = action.payload;
      // 更新导出的 availableModels
      availableModels = action.payload;
      // 同步选中模型信息，确保名称与最新配置一致
      if (action.payload.length > 0) {
        const matchedModel = action.payload.find(m => isSameModelIdentity(m, state.selectedModel));
        if (matchedModel) {
          state.selectedModel = matchedModel;
        } else {
          // 如果当前选中的模型不在新的可用模型列表中，选择第一个可用模型
          state.selectedModel = action.payload[0];
        }
      }
    },
  },
});

export const { setSelectedModel, setAvailableModels } = modelSlice.actions;
export default modelSlice.reducer; 

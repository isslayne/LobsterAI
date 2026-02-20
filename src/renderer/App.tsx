import React, { useState, useCallback, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from './store';
import { useAppInit } from './hooks/useAppInit';
import { useToast } from './hooks/useToast';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import LoadingScreen from './components/shared/LoadingScreen';
import ErrorScreen from './components/shared/ErrorScreen';
import Sidebar from './components/sidebar/Sidebar';
import CoworkView from './components/cowork/CoworkView';
import { coworkService } from './services/cowork';
import { configService } from './services/config';
import { apiService } from './services/api';
import { i18nService } from './services/i18n';
import { setAvailableModels } from './store/slices/modelSlice';
import { clearSelection } from './store/slices/quickActionSlice';

export type MainView = 'cowork' | 'skills' | 'scheduledTasks';

export interface SettingsOpenOptions {
  initialTab?: string;
  notice?: string;
}

const App: React.FC = () => {
  const { isInitialized, initError } = useAppInit();
  const { toastMessage, showToast } = useToast();
  const { updateInfo, handleOpenUpdateModal, handleConfirmUpdate, showUpdateModal, setShowUpdateModal } = useAppUpdate(isInitialized, showToast);

  const [showSettings, setShowSettings] = useState(false);
  const [settingsOptions, setSettingsOptions] = useState<SettingsOpenOptions>({});
  const [mainView, setMainView] = useState<MainView>('cowork');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [, forceLanguageRefresh] = useState(0);

  const dispatch = useDispatch();
  const selectedModel = useSelector((state: RootState) => state.model.selectedModel);
  const currentSessionId = useSelector((state: RootState) => state.cowork.currentSessionId);
  const isWindows = window.electron.platform === 'win32';

  // Phase 4+ will use these
  void showSettings; void settingsOptions; void isWindows;
  void updateInfo; void showUpdateModal; void setShowUpdateModal;
  void handleOpenUpdateModal; void handleConfirmUpdate;

  useEffect(() => {
    const unsubscribe = i18nService.subscribe(() => {
      forceLanguageRefresh((prev) => prev + 1);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isInitialized || !selectedModel?.id) return;
    const config = configService.getConfig();
    if (config.model.defaultModel === selectedModel.id) return;
    void configService.updateConfig({
      model: { ...config.model, defaultModel: selectedModel.id },
    });
  }, [isInitialized, selectedModel?.id]);

  const handleShowSettings = useCallback((options?: SettingsOpenOptions) => {
    setSettingsOptions({ initialTab: options?.initialTab, notice: options?.notice });
    setShowSettings(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setShowSettings(false);
    const config = configService.getConfig();
    apiService.setConfig({ apiKey: config.api.key, baseUrl: config.api.baseUrl });
    if (config.providers) {
      const allModels: { id: string; name: string; provider?: string; supportsImage?: boolean }[] = [];
      Object.entries(config.providers).forEach(([providerName, providerConfig]) => {
        if (providerConfig.enabled && providerConfig.models) {
          providerConfig.models.forEach((model: { id: string; name: string; supportsImage?: boolean }) => {
            allModels.push({
              id: model.id,
              name: model.name,
              provider: providerName.charAt(0).toUpperCase() + providerName.slice(1),
              supportsImage: model.supportsImage ?? false,
            });
          });
        }
      });
      if (allModels.length > 0) dispatch(setAvailableModels(allModels));
    }
  }, [dispatch]);
  void handleCloseSettings;

  const handleNewChat = useCallback(() => {
    const shouldClearInput = mainView === 'cowork' || !!currentSessionId;
    coworkService.clearSession();
    dispatch(clearSelection());
    setMainView('cowork');
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('cowork:focus-input', { detail: { clear: shouldClearInput } }));
    }, 0);
  }, [dispatch, mainView, currentSessionId]);

  const handleViewSession = useCallback(async (sessionId: string) => {
    setMainView('cowork');
    await coworkService.loadSession(sessionId);
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((prev) => !prev);
  }, []);

  useGlobalShortcuts({
    onNewChat: handleNewChat,
    onShowSettings: handleShowSettings,
    onViewSession: handleViewSession,
  });

  if (!isInitialized) {
    return (
      <div className="h-screen overflow-hidden flex flex-col bg-surface-muted">
        <LoadingScreen />
      </div>
    );
  }

  if (initError) {
    return (
      <div className="h-screen overflow-hidden flex flex-col bg-surface-muted">
        <ErrorScreen error={initError} onShowSettings={() => handleShowSettings()} />
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-surface-muted">
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl bg-surface border border-border text-content text-sm shadow-elevated animate-toast-in">
          {toastMessage}
        </div>
      )}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          onShowSettings={handleShowSettings}
          activeView={mainView}
          onShowSkills={() => setMainView('skills')}
          onShowCowork={() => setMainView('cowork')}
          onShowScheduledTasks={() => setMainView('scheduledTasks')}
          onNewChat={handleNewChat}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebar}
          updateBadge={!isSidebarCollapsed && updateInfo ? (
            <button onClick={handleOpenUpdateModal} className="text-xs text-accent hover:text-accent-light">
              v{updateInfo.latestVersion}
            </button>
          ) : null}
        />

        {/* Main content */}
        <div className={`flex-1 min-w-0 py-1.5 pr-1.5 ${isSidebarCollapsed ? 'pl-1.5' : ''}`}>
          <div className="h-full rounded-xl bg-base overflow-hidden">
            {mainView === 'cowork' ? (
              <CoworkView
                onRequestAppSettings={handleShowSettings}
                onShowSkills={() => setMainView('skills')}
                isSidebarCollapsed={isSidebarCollapsed}
                onToggleSidebar={handleToggleSidebar}
                onNewChat={handleNewChat}
                updateBadge={updateInfo ? (
                  <button onClick={handleOpenUpdateModal} className="text-xs text-accent hover:text-accent-light">v{updateInfo.latestVersion}</button>
                ) : undefined}
              />
            ) : mainView === 'skills' ? (
              <div className="h-full flex items-center justify-center text-content-secondary text-sm">
                {i18nService.t('skills')} - Phase 5
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-content-secondary text-sm">
                {i18nService.t('scheduledTasks')} - Phase 5
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;

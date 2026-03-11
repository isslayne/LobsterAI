import React, { useState, useCallback, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from './store';
import { useAppInit } from './hooks/useAppInit';
import { useToast } from './hooks/useToast';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import LoadingScreen from './components/shared/LoadingScreen';
import ErrorScreen from './components/shared/ErrorScreen';
import Toast from './components/shared/Toast';
import Sidebar from './components/sidebar/Sidebar';
import CoworkView from './components/cowork/CoworkView';
import PermissionOverlay from './components/cowork/PermissionOverlay';
import Settings from './components/settings/Settings';
import SkillsView from './components/skills/SkillsView';
import ScheduledTasksView from './components/scheduledTasks/ScheduledTasksView';
import { McpView } from './components/mcp';
import WindowTitleBar from './components/window/WindowTitleBar';
import AppUpdateModal from './components/update/AppUpdateModal';
import { coworkService } from './services/cowork';
import { configService } from './services/config';
import { apiService } from './services/api';
import { i18nService } from './services/i18n';
import { setAvailableModels } from './store/slices/modelSlice';
import { clearSelection } from './store/slices/quickActionSlice';

export type MainView = 'cowork' | 'skills' | 'scheduledTasks' | 'mcp';

export interface SettingsOpenOptions {
  initialTab?: string;
  notice?: string;
}

const App: React.FC = () => {
  const { isInitialized, initError } = useAppInit();
  const { toastMessage, showToast, clearToast } = useToast();
  const {
    updateInfo, handleOpenUpdateModal, handleConfirmUpdate, showUpdateModal, setShowUpdateModal,
    updateModalState, downloadProgress, updateError, handleCancelDownload, handleRetryUpdate,
  } = useAppUpdate(isInitialized, showToast);

  const [showSettings, setShowSettings] = useState(false);
  const [settingsOptions, setSettingsOptions] = useState<SettingsOpenOptions>({});
  const [mainView, setMainView] = useState<MainView>('cowork');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSidebarFullyCollapsed, setIsSidebarFullyCollapsed] = useState(false);
  const [, forceLanguageRefresh] = useState(0);

  const dispatch = useDispatch();
  const selectedModel = useSelector((state: RootState) => state.model.selectedModel);
  const currentSessionId = useSelector((state: RootState) => state.cowork.currentSessionId);

  useEffect(() => {
    const unsubscribe = i18nService.subscribe(() => forceLanguageRefresh((p) => p + 1));
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isInitialized || !selectedModel?.id) return;
    const config = configService.getConfig();
    if (config.model.defaultModel === selectedModel.id && config.model.defaultModelProvider === selectedModel.providerKey) return;
    void configService.updateConfig({ model: { ...config.model, defaultModel: selectedModel.id, defaultModelProvider: selectedModel.providerKey } });
  }, [isInitialized, selectedModel?.id, selectedModel?.providerKey]);

  const handleShowSettings = useCallback((options?: SettingsOpenOptions) => {
    setSettingsOptions({ initialTab: options?.initialTab, notice: options?.notice });
    setShowSettings(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setShowSettings(false);
    const config = configService.getConfig();
    apiService.setConfig({ apiKey: config.api.key, baseUrl: config.api.baseUrl });
    if (config.providers) {
      const allModels: { id: string; name: string; provider?: string; providerKey?: string; supportsImage?: boolean }[] = [];
      Object.entries(config.providers).forEach(([providerName, providerConfig]) => {
        if (providerConfig.enabled && providerConfig.models) {
          providerConfig.models.forEach((model: { id: string; name: string; supportsImage?: boolean }) => {
            allModels.push({ id: model.id, name: model.name, provider: providerName.charAt(0).toUpperCase() + providerName.slice(1), providerKey: providerName, supportsImage: model.supportsImage ?? false });
          });
        }
      });
      if (allModels.length > 0) dispatch(setAvailableModels(allModels));
    }
  }, [dispatch]);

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
    setIsSidebarCollapsed((prev) => {
      if (prev) setIsSidebarFullyCollapsed(false); // 展开时立即隐藏按钮
      return !prev;
    });
  }, []);

  useGlobalShortcuts({ onNewChat: handleNewChat, onShowSettings: handleShowSettings, onViewSession: handleViewSession });

  const updateBadge = updateInfo ? (
    <button onClick={handleOpenUpdateModal} className="text-xs text-accent hover:text-accent-light">
      v{updateInfo.latestVersion}
    </button>
  ) : undefined;

  if (!isInitialized) {
    return <div className="h-screen overflow-hidden flex flex-col bg-surface-muted"><LoadingScreen /></div>;
  }

  if (initError) {
    return <div className="h-screen overflow-hidden flex flex-col bg-surface-muted"><ErrorScreen error={initError} onShowSettings={() => handleShowSettings()} /></div>;
  }

  return (
    <div className="relative h-screen overflow-hidden flex flex-col bg-surface-muted">
      <WindowTitleBar />
      {toastMessage && <Toast message={toastMessage} onClose={clearToast} />}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          onShowSettings={handleShowSettings}
          activeView={mainView}
          onShowSkills={() => setMainView('skills')}
          onShowCowork={() => setMainView('cowork')}
          onShowScheduledTasks={() => setMainView('scheduledTasks')}
          onShowMcp={() => setMainView('mcp')}
          onNewChat={handleNewChat}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebar}
          onCollapsed={() => setIsSidebarFullyCollapsed(true)}
          updateBadge={!isSidebarCollapsed ? updateBadge : null}
        />

        <div className={`flex-1 min-w-0 py-1.5 pr-1.5 ${isSidebarCollapsed ? 'pl-1.5' : ''}`} style={{ transition: 'padding-left 280ms cubic-bezier(0.4,0,1,1) 50ms' }}>
          <div className="h-full rounded-xl bg-base overflow-hidden">
            {mainView === 'cowork' && (
              <CoworkView
                onRequestAppSettings={handleShowSettings}
                onShowSkills={() => setMainView('skills')}
                isSidebarCollapsed={isSidebarFullyCollapsed}
                isCollapsing={isSidebarCollapsed}
                onToggleSidebar={handleToggleSidebar}
                onNewChat={handleNewChat}
                updateBadge={isSidebarFullyCollapsed ? updateBadge : undefined}
              />
            )}
            {mainView === 'skills' && (
              <SkillsView
                isSidebarCollapsed={isSidebarFullyCollapsed}
                isCollapsing={isSidebarCollapsed}
                onToggleSidebar={handleToggleSidebar}
                onNewChat={handleNewChat}
                updateBadge={isSidebarFullyCollapsed ? updateBadge : undefined}
              />
            )}
            {mainView === 'scheduledTasks' && (
              <ScheduledTasksView
                isSidebarCollapsed={isSidebarFullyCollapsed}
                isCollapsing={isSidebarCollapsed}
                onToggleSidebar={handleToggleSidebar}
                onNewChat={handleNewChat}
                updateBadge={isSidebarFullyCollapsed ? updateBadge : undefined}
              />
            )}
            {mainView === 'mcp' && (
              <McpView
                isSidebarCollapsed={isSidebarFullyCollapsed}
                isCollapsing={isSidebarCollapsed}
                onToggleSidebar={handleToggleSidebar}
                onNewChat={handleNewChat}
                updateBadge={isSidebarFullyCollapsed ? updateBadge : undefined}
              />
            )}
          </div>
        </div>
      </div>

      {showSettings && (
        <Settings
          onClose={handleCloseSettings}
          initialTab={settingsOptions.initialTab}
          notice={settingsOptions.notice}
        />
      )}

      {showUpdateModal && updateInfo && (
        <AppUpdateModal
          updateInfo={updateInfo}
          onConfirm={handleConfirmUpdate}
          onCancel={() => setShowUpdateModal(false)}
          modalState={updateModalState}
          downloadProgress={downloadProgress}
          errorMessage={updateError}
          onCancelDownload={handleCancelDownload}
          onRetry={handleRetryUpdate}
        />
      )}

      <PermissionOverlay />
    </div>
  );
};

export default App;

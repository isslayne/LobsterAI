import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { clearCurrentSession, setCurrentSession, setStreaming } from '../../store/slices/coworkSlice';
import { clearActiveSkills, setActiveSkillIds } from '../../store/slices/skillSlice';
import { setActions, selectAction, clearSelection } from '../../store/slices/quickActionSlice';
import { coworkService } from '../../services/cowork';
import { skillService } from '../../services/skill';
import { quickActionService } from '../../services/quickAction';
import { i18nService } from '../../services/i18n';
import PromptInput, { type PromptInputRef } from './PromptInput';
import SessionDetail from './SessionDetail';
import type { SettingsOpenOptions } from '../../App';
import type { CoworkSession } from '../../types/cowork';

export interface CoworkViewProps {
  onRequestAppSettings?: (options?: SettingsOpenOptions) => void;
  onShowSkills?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

const CoworkView: React.FC<CoworkViewProps> = ({
  onRequestAppSettings, onShowSkills, isSidebarCollapsed, onToggleSidebar, onNewChat, updateBadge,
}) => {
  const dispatch = useDispatch();
  const isMac = window.electron.platform === 'darwin';
  const [isInitialized, setIsInitialized] = useState(false);
  const isStartingRef = useRef(false);
  const pendingStartRef = useRef<{ requestId: number; cancelled: boolean } | null>(null);
  const startRequestIdRef = useRef(0);
  const promptInputRef = useRef<PromptInputRef>(null);

  const { currentSession, isStreaming, config } = useSelector((state: RootState) => state.cowork);
  const activeSkillIds = useSelector((state: RootState) => state.skill.activeSkillIds);
  const skills = useSelector((state: RootState) => state.skill.skills);
  const quickActions = useSelector((state: RootState) => state.quickAction.actions);
  const selectedActionId = useSelector((state: RootState) => state.quickAction.selectedActionId);

  const buildApiConfigNotice = (error?: string) => {
    const baseNotice = i18nService.t('coworkModelSettingsRequired');
    if (!error) return baseNotice;
    const n = error.trim();
    if (n.startsWith('No enabled provider found for model:') || n === 'No available model configured in enabled providers.') {
      return baseNotice;
    }
    return `${baseNotice} (${error})`;
  };

  useEffect(() => {
    const init = async () => {
      await coworkService.init();
      try {
        quickActionService.initialize();
        const actions = await quickActionService.getLocalizedActions();
        dispatch(setActions(actions));
      } catch (error) {
        console.error('Failed to load quick actions:', error);
      }
      try {
        const apiConfig = await coworkService.checkApiConfig();
        if (apiConfig && !apiConfig.hasConfig) {
          onRequestAppSettings?.({ initialTab: 'model', notice: buildApiConfigNotice(apiConfig.error) });
        }
      } catch (error) {
        console.error('Failed to check cowork API config:', error);
      }
      setIsInitialized(true);
    };
    init();

    const unsubscribe = quickActionService.subscribe(async () => {
      try {
        const actions = await quickActionService.getLocalizedActions();
        dispatch(setActions(actions));
      } catch (error) {
        console.error('Failed to reload quick actions:', error);
      }
    });
    return unsubscribe;
  }, [dispatch]);

  const handleStartSession = async (prompt: string, skillPrompt?: string) => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    const requestId = ++startRequestIdRef.current;
    pendingStartRef.current = { requestId, cancelled: false };
    const isPendingCancelled = () => {
      const p = pendingStartRef.current;
      return !p || p.requestId !== requestId || p.cancelled;
    };

    try {
      try {
        const apiConfig = await coworkService.checkApiConfig();
        if (apiConfig && !apiConfig.hasConfig) {
          onRequestAppSettings?.({ initialTab: 'model', notice: buildApiConfigNotice() });
          isStartingRef.current = false;
          return;
        }
      } catch (error) {
        console.error('Failed to check cowork API config:', error);
      }

      const tempSessionId = `temp-${Date.now()}`;
      const fallbackTitle = prompt.split('\n')[0].slice(0, 50) || i18nService.t('coworkNewSession');
      const now = Date.now();
      const sessionSkillIds = [...activeSkillIds];

      const tempSession: CoworkSession = {
        id: tempSessionId,
        title: fallbackTitle,
        claudeSessionId: null,
        status: 'running',
        pinned: false,
        createdAt: now,
        updatedAt: now,
        cwd: config.workingDirectory || '',
        systemPrompt: '',
        executionMode: config.executionMode || 'local',
        activeSkillIds: sessionSkillIds,
        messages: [{
          id: `msg-${now}`,
          type: 'user',
          content: prompt,
          timestamp: now,
          metadata: sessionSkillIds.length > 0 ? { skillIds: sessionSkillIds } : undefined,
        }],
      };

      dispatch(setCurrentSession(tempSession));
      dispatch(setStreaming(true));
      dispatch(clearActiveSkills());
      dispatch(clearSelection());

      let effectiveSkillPrompt = skillPrompt;
      if (!skillPrompt) {
        effectiveSkillPrompt = await skillService.getAutoRoutingPrompt() || undefined;
      }
      const combinedSystemPrompt = [effectiveSkillPrompt, config.systemPrompt]
        .filter(p => p?.trim())
        .join('\n\n') || undefined;

      const [generatedTitle] = await Promise.all([
        coworkService.generateSessionTitle(prompt).catch(error => {
          console.error('Failed to generate cowork session title:', error);
          return null;
        }),
        new Promise(resolve => setTimeout(resolve, 0)),
      ]);

      if (isPendingCancelled()) return;

      const title = generatedTitle?.trim() || fallbackTitle;
      const startedSession = await coworkService.startSession({
        prompt, title,
        cwd: config.workingDirectory || undefined,
        systemPrompt: combinedSystemPrompt,
        activeSkillIds: sessionSkillIds,
      });

      if (isPendingCancelled() && startedSession) {
        await coworkService.stopSession(startedSession.id);
      }
    } finally {
      if (pendingStartRef.current?.requestId === requestId) pendingStartRef.current = null;
      isStartingRef.current = false;
    }
  };

  const handleContinueSession = async (prompt: string, skillPrompt?: string) => {
    if (!currentSession) return;
    const sessionSkillIds = [...activeSkillIds];
    if (sessionSkillIds.length > 0) dispatch(clearActiveSkills());

    let effectiveSkillPrompt = skillPrompt;
    if (!skillPrompt) {
      effectiveSkillPrompt = await skillService.getAutoRoutingPrompt() || undefined;
    }
    const combinedSystemPrompt = [effectiveSkillPrompt, config.systemPrompt]
      .filter(p => p?.trim())
      .join('\n\n') || undefined;

    await coworkService.continueSession({
      sessionId: currentSession.id,
      prompt,
      systemPrompt: combinedSystemPrompt,
      activeSkillIds: sessionSkillIds.length > 0 ? sessionSkillIds : undefined,
    });
  };

  const handleStopSession = async () => {
    if (!currentSession) return;
    if (currentSession.id.startsWith('temp-') && pendingStartRef.current) {
      pendingStartRef.current.cancelled = true;
    }
    await coworkService.stopSession(currentSession.id);
  };

  const selectedAction = useMemo(() => {
    return quickActions.find(a => a.id === selectedActionId);
  }, [quickActions, selectedActionId]);

  const handleActionSelect = (actionId: string) => {
    dispatch(selectAction(actionId));
    const action = quickActions.find(a => a.id === actionId);
    if (action) {
      const targetSkill = skills.find(s => s.id === action.skillMapping);
      if (targetSkill) dispatch(setActiveSkillIds([targetSkill.id]));
    }
  };

  useEffect(() => {
    if (!selectedActionId) return;
    const action = quickActions.find(a => a.id === selectedActionId);
    if (action) {
      const stillActive = activeSkillIds.includes(action.skillMapping);
      if (!stillActive) dispatch(clearSelection());
    }
  }, [activeSkillIds]);

  const handleQuickActionPromptSelect = (prompt: string) => {
    promptInputRef.current?.setValue(prompt);
    promptInputRef.current?.focus();
  };

  useEffect(() => {
    const handleNewSession = () => {
      dispatch(clearCurrentSession());
      dispatch(clearSelection());
      window.dispatchEvent(new CustomEvent('cowork:focus-input', { detail: { clear: true } }));
    };
    window.addEventListener('cowork:shortcut:new-session', handleNewSession);
    return () => window.removeEventListener('cowork:shortcut:new-session', handleNewSession);
  }, [dispatch]);

  // Suppress unused var warnings for Phase 5 integration
  void selectedAction; void handleActionSelect; void handleQuickActionPromptSelect;
  void isMac; void isSidebarCollapsed; void onToggleSidebar; void onNewChat; void updateBadge;

  if (!isInitialized) {
    return (
      <div className="h-full flex items-center justify-center bg-base">
        <span className="text-content-secondary text-sm">{i18nService.t('loading')}</span>
      </div>
    );
  }

  if (currentSession) {
    return (
      <SessionDetail
        onManageSkills={() => onShowSkills?.()}
        onContinue={handleContinueSession}
        onStop={handleStopSession}
        onNavigateHome={() => dispatch(clearCurrentSession())}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={onToggleSidebar}
        onNewChat={onNewChat}
        updateBadge={updateBadge}
      />
    );
  }

  return (
    <div className="h-full flex flex-col bg-base">
      {/* Welcome content */}
      <div className="flex-1 flex items-center justify-center overflow-y-auto">
        <div className="w-full max-w-[960px] px-4 py-16 space-y-12">
          <div className="text-center space-y-5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-accent flex items-center justify-center">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-content">{i18nService.t('coworkWelcome')}</h2>
            <p className="text-sm text-content-secondary max-w-md mx-auto">{i18nService.t('coworkDescription')}</p>
          </div>

          <div className="space-y-3">
            <PromptInput
              ref={promptInputRef}
              onSubmit={handleStartSession}
              onStop={handleStopSession}
              isStreaming={isStreaming}
              placeholder={i18nService.t('coworkPlaceholder')}
              size="large"
              workingDirectory={config.workingDirectory}
              onWorkingDirectoryChange={async (dir: string) => {
                await coworkService.updateConfig({ workingDirectory: dir });
              }}
              showFolderSelector
              onManageSkills={() => onShowSkills?.()}
            />
          </div>

          {/* Quick actions placeholder - will be implemented in Phase 5 */}
          <div className="flex flex-wrap gap-3 justify-center">
            {quickActions.slice(0, 4).map((action) => (
              <button
                key={action.id}
                onClick={() => handleActionSelect(action.id)}
                className="px-4 py-2 rounded-xl border border-border text-sm text-content-secondary hover:text-content hover:bg-surface-hover hover:border-accent-border"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoworkView;

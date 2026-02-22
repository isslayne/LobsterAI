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
  isCollapsing?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

const CoworkView: React.FC<CoworkViewProps> = ({
  onRequestAppSettings, onShowSkills, isSidebarCollapsed, isCollapsing, onToggleSidebar, onNewChat, updateBadge,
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

  void isMac; void updateBadge;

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
        isCollapsing={isCollapsing}
        onToggleSidebar={onToggleSidebar}
        onNewChat={onNewChat}
        updateBadge={updateBadge}
      />
    );
  }

  return (
    <div className="h-full flex flex-col bg-base">
      {/* Titlebar */}
      <div className="draggable flex h-12 items-center px-4 shrink-0">
        {isSidebarCollapsed && (
          <div className={`non-draggable flex items-center gap-1 ${isMac ? 'pl-[68px]' : ''}`}>
            <button
              type="button"
              onClick={onToggleSidebar}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover"
              aria-label={i18nService.t('expand')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 3v18" />
              </svg>
            </button>
          </div>
        )}
      </div>
      {/* Welcome content */}
      <div className="flex-1 flex items-center justify-center overflow-y-auto">
        <div className="w-full max-w-[960px] px-4 py-16 space-y-12">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-accent flex items-center justify-center">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1C1E2C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 8V4H8" /><rect width="16" height="12" x="4" y="8" rx="2" /><path d="M2 14h2" /><path d="M20 14h2" /><path d="M15 13v2" /><path d="M9 13v2" />
              </svg>
            </div>
            <h2 className="text-[30px] font-bold tracking-tight text-content">{i18nService.t('coworkWelcome')}</h2>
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

          {/* Quick actions */}
          <div className="space-y-4">
            {selectedAction ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-content">{selectedAction.label}</h3>
                  <button onClick={() => dispatch(clearSelection())} className="text-xs text-content-tertiary hover:text-content-secondary">
                    {i18nService.t('back') || '返回'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedAction.prompts.map((prompt) => (
                    <button
                      key={prompt.id}
                      onClick={() => handleQuickActionPromptSelect(prompt.prompt)}
                      className="text-left px-4 py-3 rounded-xl border border-border bg-surface hover:bg-surface-hover hover:border-accent-border"
                    >
                      <div className="text-sm font-medium text-content">{prompt.label}</div>
                      {prompt.description && <div className="text-xs text-content-secondary mt-1">{prompt.description}</div>}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3 justify-center">
                {quickActions.slice(0, 4).map((action, idx) => {
                  const iconMap: Record<number, { icon: React.ReactNode; color: string }> = {
                    0: { color: '#F59E0B', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg> },
                    1: { color: '#8B5CF6', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg> },
                    2: { color: '#10B981', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 6 3 6 3s3 0 6-3v-5" /></svg> },
                    3: { color: '#7C6EF6', icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7C6EF6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg> },
                  };
                  const meta = iconMap[idx] || { color: '#8E90A6', icon: null };
                  return (
                    <button
                      key={action.id}
                      onClick={() => handleActionSelect(action.id)}
                      className="flex items-center gap-2 h-10 px-4 rounded-[20px] bg-surface border border-border text-[13px] font-medium text-content-secondary hover:bg-surface-hover hover:border-accent-border"
                    >
                      {meta.icon}
                      {action.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoworkView;

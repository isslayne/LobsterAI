import React, { useEffect, useLayoutEffect, useState, useRef, useMemo } from 'react';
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

  const [isPanelExiting, setIsPanelExiting] = useState(false);
  const nextActionIdRef = useRef<string | null | undefined>(undefined);
  const titleAndInputRef = useRef<HTMLDivElement>(null);
  const contentTopRef = useRef<number | null>(null);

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

      const startedSession = await coworkService.startSession({
        prompt,
        title: fallbackTitle,
        cwd: config.workingDirectory || undefined,
        systemPrompt: combinedSystemPrompt,
        activeSkillIds: sessionSkillIds,
      });

      if (isPendingCancelled() && startedSession) {
        await coworkService.stopSession(startedSession.id);
      }

      // Generate title in background (fire-and-forget), update via rename.
      // Capture cancelled state now — pendingStartRef.current is cleared in finally.
      const shouldGenerateTitle = startedSession && !isPendingCancelled();
      if (shouldGenerateTitle) {
        const sessionId = startedSession.id;
        coworkService.generateSessionTitle(prompt)
          .then(generatedTitle => {
            const title = generatedTitle?.trim();
            if (title) {
              coworkService.renameSession(sessionId, title);
            }
          })
          .catch(err => console.error('Failed to generate cowork session title:', err));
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
    if (isPanelExiting) return;
    nextActionIdRef.current = actionId;
    setIsPanelExiting(true);
    const action = quickActions.find(a => a.id === actionId);
    if (action) {
      const targetSkill = skills.find(s => s.id === action.skillMapping);
      if (targetSkill) dispatch(setActiveSkillIds([targetSkill.id]));
    }
  };

  const handleBackClick = () => {
    if (isPanelExiting) return;
    nextActionIdRef.current = null;
    setIsPanelExiting(true);
  };

  const handlePanelAnimationEnd = () => {
    if (!isPanelExiting) return;
    if (titleAndInputRef.current) {
      contentTopRef.current = titleAndInputRef.current.getBoundingClientRect().top;
    }
    const next = nextActionIdRef.current;
    if (next === null) {
      dispatch(clearSelection());
    } else if (next !== undefined) {
      dispatch(selectAction(next));
    }
    nextActionIdRef.current = undefined;
    setIsPanelExiting(false);
  };

  useLayoutEffect(() => {
    const el = titleAndInputRef.current;
    const prevTop = contentTopRef.current;
    if (!el || prevTop === null) return;

    const newTop = el.getBoundingClientRect().top;
    const delta = prevTop - newTop;
    contentTopRef.current = null;

    if (Math.abs(delta) < 2) return;

    el.style.transition = 'none';
    el.style.transform = `translateY(${delta}px)`;
    el.getBoundingClientRect(); // force reflow
    el.style.transition = 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1)';
    el.style.transform = 'translateY(0)';

    const timer = setTimeout(() => {
      if (el) { el.style.transform = ''; el.style.transition = ''; }
    }, 280);
    return () => clearTimeout(timer);
  }, [selectedAction]);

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
          <div ref={titleAndInputRef} className="space-y-12">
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
          </div>

          {/* Quick actions */}
          {(() => {
            const cardMeta = [
              {
                color: '#F59E0B',
                activeClass: 'bg-[#F59E0B18] border-[#F59E0B60] text-[#F59E0B]',
                hoverClass: 'hover:bg-[#F59E0B18] hover:border-[#F59E0B60] hover:text-[#F59E0B]',
                icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/></svg>,
              },
              {
                color: '#8B5CF6',
                activeClass: 'bg-[#8B5CF618] border-[#8B5CF660] text-[#8B5CF6]',
                hoverClass: 'hover:bg-[#8B5CF618] hover:border-[#8B5CF660] hover:text-[#8B5CF6]',
                icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
              },
              {
                color: '#10B981',
                activeClass: 'bg-[#10B98118] border-[#10B98160] text-[#10B981]',
                hoverClass: 'hover:bg-[#10B98118] hover:border-[#10B98160] hover:text-[#10B981]',
                icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>,
              },
              {
                color: 'var(--t-accent)',
                activeClass: 'bg-accent-bg-hover border-accent-bg-strong text-accent',
                hoverClass: 'hover:bg-accent-bg-hover hover:border-accent-bg-strong hover:text-accent',
                icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
              },
            ];
            const selectedMeta = selectedAction
              ? (cardMeta[quickActions.findIndex(a => a.id === selectedAction.id)] || { color: '#8E90A6', icon: null })
              : null;
            return (
              <div
                className={isPanelExiting ? 'animate-panel-slide-out' : 'animate-panel-slide-in'}
                onAnimationEnd={handlePanelAnimationEnd}
              >
                {selectedAction && selectedMeta ? (
                  <div className="rounded-2xl border border-border bg-base p-5 space-y-4">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span style={{ color: selectedMeta.color, display: 'flex', alignItems: 'center' }}>{selectedMeta.icon}</span>
                        <span className="text-[14px] font-semibold text-content">{selectedAction.label}</span>
                        <span className="text-[12px] text-content-tertiary">({selectedAction.prompts.length})</span>
                      </div>
                      <button
                        onClick={handleBackClick}
                        className="w-6 h-6 flex items-center justify-center rounded-[6px] text-content-tertiary hover:bg-surface-hover"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </button>
                    </div>
                    {/* Template grid */}
                    <div className="grid grid-cols-3 gap-[10px]">
                      {selectedAction.prompts.map((prompt) => (
                        <button
                          key={prompt.id}
                          onClick={() => handleQuickActionPromptSelect(prompt.prompt)}
                          className="text-left h-[72px] px-4 py-[14px] rounded-[10px] bg-surface flex flex-col gap-[6px] hover:bg-surface-hover transition-colors"
                        >
                          <div className="flex items-center gap-[6px]">
                            <span style={{ color: selectedMeta.color, display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                              {React.cloneElement(selectedMeta.icon as React.ReactElement<React.SVGProps<SVGSVGElement>>, { width: 14, height: 14 })}
                            </span>
                            <span className="text-[12px] font-semibold text-content truncate">{prompt.label}</span>
                          </div>
                          {prompt.description && (
                            <div className="text-[11px] text-content-tertiary leading-snug line-clamp-2">{prompt.description}</div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {quickActions.slice(0, 4).map((action, idx) => {
                      const meta = cardMeta[idx] || { color: '#8E90A6', activeClass: '', hoverClass: '', icon: null };
                      const isSelected = selectedActionId === action.id;
                      return (
                        <button
                          key={action.id}
                          onClick={() => handleActionSelect(action.id)}
                          className={`flex items-center gap-2 h-10 px-4 rounded-[20px] border text-[13px] font-medium transition-colors duration-200 ${
                            isSelected
                              ? meta.activeClass
                              : `bg-base border-border text-content-secondary ${meta.hoverClass}`
                          }`}
                        >
                          <span style={{ color: meta.color, display: 'flex', alignItems: 'center' }}>{meta.icon}</span>
                          {action.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default CoworkView;

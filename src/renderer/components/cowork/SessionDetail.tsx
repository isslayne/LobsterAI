import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { i18nService } from '../../services/i18n';
import { coworkService } from '../../services/cowork';
import type { CoworkMessage, CoworkMessageMetadata } from '../../types/cowork';
import type { Skill } from '../../types/skill';
import PromptInput from './PromptInput';
import MarkdownContent from '../shared/MarkdownContent';
import {
  buildDisplayItems, buildConversationTurns, getVisibleAssistantItems,
  hasRenderableAssistantContent, hasText, formatToolInput, getToolInputSummary,
  getToolResultDisplay,
  type ConversationTurn, type ToolGroupItem,
} from './messageUtils';
import { getCompactFolderName } from '../../utils/path';

const AUTO_SCROLL_THRESHOLD = 120;

export interface SessionDetailProps {
  onManageSkills?: () => void;
  onContinue: (prompt: string, skillPrompt?: string) => void;
  onStop: () => void;
  onNavigateHome?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

const ToolCallGroupView: React.FC<{ group: ToolGroupItem; isLast?: boolean }> = ({ group, isLast = true }) => {
  const { toolUse, toolResult } = group;
  const toolName = typeof toolUse.metadata?.toolName === 'string' ? toolUse.metadata.toolName : 'Tool';
  const toolInput = toolUse.metadata?.toolInput;
  const toolInputSummary = getToolInputSummary(toolName, toolInput);
  const toolResultDisplay = toolResult ? getToolResultDisplay(toolResult) : '';
  const isError = Boolean(toolResult?.metadata?.isError || toolResult?.metadata?.error);
  const [isExpanded, setIsExpanded] = useState(false);
  const isBash = toolName === 'Bash';
  const toolInputDisplay = formatToolInput(toolName, toolInput);

  return (
    <div className="relative py-1">
      {!isLast && <div className="absolute left-[3.5px] top-[14px] bottom-[-8px] w-px bg-content-tertiary/30" />}
      <button onClick={() => setIsExpanded(!isExpanded)} className="w-full flex items-start gap-2 text-left group relative z-10">
        <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${!toolResult ? 'bg-accent animate-pulse' : isError ? 'bg-danger' : 'bg-success'}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-content-secondary">{toolName}</span>
            {toolInputSummary && <code className="text-xs text-content-tertiary font-mono truncate max-w-[400px]">{toolInputSummary}</code>}
          </div>
          {!toolResult && <div className="text-xs text-content-tertiary mt-0.5">{i18nService.t('coworkToolRunning')}</div>}
        </div>
      </button>
      {isExpanded && (
        <div className="ml-4 mt-2">
          {isBash ? (
            <div className="rounded-lg overflow-hidden border border-border">
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-inset">
                <div className="w-2.5 h-2.5 rounded-full bg-danger" />
                <div className="w-2.5 h-2.5 rounded-full bg-warning" />
                <div className="w-2.5 h-2.5 rounded-full bg-success" />
                <span className="ml-2 text-[10px] text-content-tertiary font-medium">Terminal</span>
              </div>
              <div className="bg-surface-inset px-3 py-3 max-h-72 overflow-y-auto font-mono text-xs">
                {toolInputDisplay && <div className="text-content"><span className="text-accent select-none">$ </span><span className="whitespace-pre-wrap break-words">{toolInputDisplay}</span></div>}
                {toolResult && toolResultDisplay && <div className={`mt-1.5 whitespace-pre-wrap break-words ${isError ? 'text-danger' : 'text-content-secondary'}`}>{toolResultDisplay}</div>}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {toolInputDisplay && <div><div className="text-[10px] font-medium text-content-tertiary uppercase tracking-wider mb-1">{i18nService.t('coworkToolInput')}</div><pre className="text-xs text-content whitespace-pre-wrap break-words font-mono max-h-48 overflow-y-auto">{toolInputDisplay}</pre></div>}
              {toolResult && <div><div className="text-[10px] font-medium text-content-tertiary uppercase tracking-wider mb-1">{i18nService.t('coworkToolResult')}</div><pre className={`text-xs whitespace-pre-wrap break-words font-mono max-h-64 overflow-y-auto ${isError ? 'text-danger' : 'text-content'}`}>{toolResultDisplay}</pre></div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const ThinkingBlockView: React.FC<{ message: CoworkMessage }> = ({ message }) => {
  const isStreaming = Boolean(message.metadata?.isStreaming);
  const [isExpanded, setIsExpanded] = useState(isStreaming);
  useEffect(() => { setIsExpanded(isStreaming); }, [isStreaming]);

  return (
    <div className="rounded-lg border border-border/50 overflow-hidden">
      <button onClick={() => setIsExpanded(!isExpanded)} className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-surface-hover/50">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-content-secondary shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}><path d="M9 18l6-6-6-6" /></svg>
        <span className="text-xs font-medium text-content-secondary">{i18nService.t('reasoning')}</span>
        {isStreaming && <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />}
      </button>
      {isExpanded && <div className="px-3 pb-3 max-h-64 overflow-y-auto"><div className="text-xs leading-relaxed text-content-secondary/80 whitespace-pre-wrap">{message.content}</div></div>}
    </div>
  );
};

const UserMessageView: React.FC<{ message: CoworkMessage; skills: Skill[] }> = ({ message, skills }) => {
  const skillIds = (message.metadata as CoworkMessageMetadata)?.skillIds || [];
  const messageSkills = skillIds.map(id => skills.find(s => s.id === id)).filter((s): s is Skill => s !== undefined);

  return (
    <div className="py-2 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="pl-4 sm:pl-8 md:pl-12">
          <div className="flex items-start gap-3 flex-row-reverse">
            <div className="w-full min-w-0 flex flex-col items-end">
              <div className="w-fit max-w-[42rem] rounded-2xl px-4 py-2.5 bg-surface text-content shadow-subtle">
                <MarkdownContent content={message.content} className="max-w-none whitespace-pre-wrap break-words" />
              </div>
              {messageSkills.length > 0 && (
                <div className="flex items-center gap-1.5 mt-1">
                  {messageSkills.map(skill => (
                    <div key={skill.id} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-accent/5" title={skill.description}>
                      <span className="text-[10px] font-medium text-accent/70 max-w-[60px] truncate">{skill.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const AssistantTurnBlockView: React.FC<{
  turn: ConversationTurn;
  showTyping?: boolean;
}> = ({ turn, showTyping = false }) => {
  const visible = getVisibleAssistantItems(turn.assistantItems);

  return (
    <div className="px-4 py-2">
      <div className="max-w-3xl mx-auto">
        <div className="flex-1 min-w-0 px-4 py-3 space-y-3">
          {visible.map((item, idx) => {
            if (item.type === 'assistant') {
              if (item.message.metadata?.isThinking) return <ThinkingBlockView key={item.message.id} message={item.message} />;
              return (
                <div key={item.message.id} className="text-content">
                  <MarkdownContent content={item.message.content} className="prose prose-invert max-w-none" />
                </div>
              );
            }
            if (item.type === 'tool_group') {
              const next = visible[idx + 1];
              return <ToolCallGroupView key={`tool-${item.group.toolUse.id}`} group={item.group} isLast={!next || next.type !== 'tool_group'} />;
            }
            if (item.type === 'system') {
              const content = hasText(item.message.content) ? item.message.content : (item.message.metadata?.error as string ?? '');
              if (!content?.trim()) return null;
              return (
                <div key={item.message.id} className="rounded-lg border border-border/70 bg-base/60 px-3 py-2">
                  <div className="text-xs whitespace-pre-wrap text-content-secondary">{content}</div>
                </div>
              );
            }
            return null;
          })}
          {showTyping && (
            <div className="flex items-center space-x-1.5 py-1">
              <div className="w-2 h-2 rounded-full bg-accent animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 rounded-full bg-accent animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 rounded-full bg-accent animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const StreamingBar: React.FC<{ messages: CoworkMessage[] }> = ({ messages }) => {
  const getStatus = (): string => {
    const resultIds = new Set<string>();
    for (const msg of messages) {
      if (msg.type === 'tool_result' && typeof msg.metadata?.toolUseId === 'string') resultIds.add(msg.metadata.toolUseId);
    }
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.type === 'tool_use') {
        const id = msg.metadata?.toolUseId;
        if (typeof id === 'string' && !resultIds.has(id)) {
          const name = typeof msg.metadata?.toolName === 'string' ? msg.metadata.toolName : null;
          if (name) return `${i18nService.t('coworkToolRunning')} ${name}...`;
        }
      }
    }
    return i18nService.t('coworkToolRunning');
  };

  return (
    <div className="shrink-0 px-4 animate-fade-in">
      <div className="max-w-3xl mx-auto">
        <div className="h-0.5 rounded-full bg-accent/30 overflow-hidden"><div className="h-full w-1/3 rounded-full bg-accent animate-shimmer" /></div>
        <div className="py-1"><span className="text-xs text-content-secondary">{getStatus()}</span></div>
      </div>
    </div>
  );
};

const SessionDetail: React.FC<SessionDetailProps> = ({
  onManageSkills, onContinue, onStop, onNavigateHome, isSidebarCollapsed, onToggleSidebar, onNewChat, updateBadge,
}) => {
  const { currentSession, isStreaming } = useSelector((state: RootState) => state.cowork);
  const skills = useSelector((state: RootState) => state.skill.skills);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const isMac = window.electron.platform === 'darwin';

  void onManageSkills; void updateBadge;

  useEffect(() => { setShouldAutoScroll(true); }, [currentSession?.id]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= AUTO_SCROLL_THRESHOLD;
    setShouldAutoScroll((prev) => prev === nearBottom ? prev : nearBottom);
  }, []);

  const lastMsg = currentSession?.messages?.[currentSession.messages.length - 1];
  useEffect(() => {
    if (shouldAutoScroll && endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [currentSession?.messages?.length, lastMsg?.content, isStreaming, shouldAutoScroll]);

  const handleOpenFolder = useCallback(async () => {
    if (!currentSession?.cwd) return;
    try { await window.electron.shell.openPath(currentSession.cwd); } catch (e) { console.error('Failed to open folder:', e); }
  }, [currentSession?.cwd]);

  if (!currentSession) return null;

  const displayItems = buildDisplayItems(currentSession.messages);
  const turns = buildConversationTurns(displayItems);

  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Header */}
      <div className="draggable flex h-12 items-center justify-between px-4 border-b border-border bg-surface/50 shrink-0">
        <div className="flex h-full items-center gap-2 min-w-0">
          {isSidebarCollapsed && (
            <div className={`non-draggable flex items-center gap-1 ${isMac ? 'pl-[68px]' : ''}`}>
              <button type="button" onClick={onToggleSidebar} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>
              </button>
              <button type="button" onClick={onNewChat} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              </button>
            </div>
          )}
          <h1 className="text-sm font-medium text-content truncate max-w-[360px]">
            {currentSession.title || i18nService.t('coworkNewSession')}
          </h1>
          {currentSession.executionMode === 'sandbox' && (
            <span className="inline-flex items-center rounded-full bg-success/10 text-success border border-success/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              {i18nService.t('coworkSandboxBadge')}
            </span>
          )}
        </div>
        <div className="non-draggable flex items-center gap-1">
          <button type="button" onClick={handleOpenFolder} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm text-content-secondary hover:bg-surface-hover hover:text-content">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z" /></svg>
            <span className="max-w-[120px] truncate text-xs">{currentSession.cwd ? getCompactFolderName(currentSession.cwd, 20) : ''}</span>
          </button>
          <button type="button" onClick={() => { if (onNavigateHome) { coworkService.deleteSession(currentSession.id); onNavigateHome(); } }} className="p-1.5 rounded-lg text-content-secondary hover:bg-surface-hover">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" /></svg>
          </button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto min-h-0 pt-3">
        {turns.map((turn, idx) => {
          const isLast = idx === turns.length - 1;
          const showTyping = isStreaming && isLast && !hasRenderableAssistantContent(turn);
          const showBlock = turn.assistantItems.length > 0 || showTyping;
          return (
            <React.Fragment key={turn.id}>
              {turn.userMessage && <UserMessageView message={turn.userMessage} skills={skills} />}
              {showBlock && <AssistantTurnBlockView turn={turn} showTyping={showTyping} />}
            </React.Fragment>
          );
        })}
        {turns.length === 0 && isStreaming && (
          <AssistantTurnBlockView turn={{ id: 'streaming-only', userMessage: null, assistantItems: [] }} showTyping />
        )}
        <div ref={endRef} className="h-20" />
      </div>

      {isStreaming && <StreamingBar messages={currentSession.messages} />}

      {/* Input */}
      <div className="p-4 shrink-0">
        <div className="max-w-3xl mx-auto">
          <PromptInput
            onSubmit={onContinue}
            onStop={onStop}
            isStreaming={isStreaming}
            placeholder={i18nService.t('coworkContinuePlaceholder')}
            onManageSkills={onManageSkills}
            size="large"
          />
        </div>
      </div>
    </div>
  );
};

export default SessionDetail;

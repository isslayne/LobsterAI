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
import { resolveLocalFilePath, mapSandboxGuestPathsInText } from './sandboxPaths';


const formatTime = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const isSameDay = (t1: number, t2: number): boolean => {
  const d1 = new Date(t1), d2 = new Date(t2);
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
};

const formatDateLabel = (ts: number): string => {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return i18nService.t('today');
  if (d.toDateString() === yesterday.toDateString()) return i18nService.t('yesterday');
  return `${d.getMonth() + 1}月${d.getDate()}日`;
};

const getTurnTimestamp = (turn: ConversationTurn): number | null => {
  if (turn.userMessage?.timestamp) return turn.userMessage.timestamp;
  for (const item of turn.assistantItems) {
    if (item.type !== 'tool_group') return item.message.timestamp;
  }
  return null;
};

const getAssistantTimestamp = (turn: ConversationTurn): number | null => {
  for (let i = turn.assistantItems.length - 1; i >= 0; i--) {
    const item = turn.assistantItems[i];
    if (item.type !== 'tool_group') return item.message.timestamp;
  }
  return null;
};

const DateDivider: React.FC<{ timestamp: number }> = ({ timestamp }) => (
  <div className="flex items-center gap-3 px-4 py-2 max-w-3xl mx-auto">
    <div className="flex-1 h-px bg-[#2A2C40]" />
    <span className="text-[11px] font-medium text-[#5C5E76] tracking-[0.5px] shrink-0">
      {formatDateLabel(timestamp)}
    </span>
    <div className="flex-1 h-px bg-[#2A2C40]" />
  </div>
);

export interface SessionDetailProps {
  onManageSkills?: () => void;
  onContinue: (prompt: string, skillPrompt?: string) => void;
  onStop: () => void;
  onNavigateHome?: () => void;
  isSidebarCollapsed?: boolean;
  isCollapsing?: boolean;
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

const INPUT_FILE_PREFIX = '输入文件: ';
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif']);

const UserMessageView: React.FC<{ message: CoworkMessage; skills: Skill[] }> = ({ message, skills }) => {
  const skillIds = (message.metadata as CoworkMessageMetadata)?.skillIds || [];
  const messageSkills = skillIds.map(id => skills.find(s => s.id === id)).filter((s): s is Skill => s !== undefined);

  const imagePaths: string[] = [];
  const otherFilePaths: string[] = [];
  const textLines: string[] = [];
  for (const line of message.content.split('\n')) {
    if (line.startsWith(INPUT_FILE_PREFIX)) {
      const filePath = line.slice(INPUT_FILE_PREFIX.length).trim();
      const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
      if (IMAGE_EXTS.has(ext)) { imagePaths.push(filePath); } else { otherFilePaths.push(filePath); }
    } else {
      textLines.push(line);
    }
  }
  const textContent = textLines.join('\n').trim();

  return (
    <div className="py-3 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="pl-4 sm:pl-8 md:pl-12">
          <div className="flex items-start gap-3 flex-row-reverse">
            <div className="w-full min-w-0 flex flex-col items-end">
              {message.timestamp ? (
                <div className="mb-1 text-[11px] text-[#5C5E76]">
                  {formatTime(message.timestamp)}
                </div>
              ) : null}
              <div className="w-fit max-w-[42rem] rounded-2xl rounded-br-[4px] px-4 py-3 text-white shadow-subtle" style={{ background: 'linear-gradient(to bottom right, var(--t-accent), var(--t-bubble-gradient-to))' }}>
                {imagePaths.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {imagePaths.map(path => (
                      <img key={path} src={`local://${path}`} alt={path.split('/').pop()} className="max-h-48 max-w-full rounded-lg object-cover" />
                    ))}
                  </div>
                )}
                {otherFilePaths.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {otherFilePaths.map(path => (
                      <div key={path} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2 py-1 text-xs text-white/90">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
                        </svg>
                        <span className="max-w-[180px] truncate">{path.split('/').pop()}</span>
                      </div>
                    ))}
                  </div>
                )}
                {textContent && (
                  <MarkdownContent content={textContent} className="text-sm max-w-none whitespace-pre-wrap break-words text-white [&_*]:text-white [&_code]:bg-white/10 [&_a]:text-white/80" />
                )}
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

const StreamingText: React.FC<{
  content: string;
  isActive: boolean;
  showCursor?: boolean;
  className?: string;
}> = ({ content, isActive, showCursor = false, className }) => {
  const [shown, setShown] = useState(isActive ? '' : content);
  const targetRef = useRef(content);
  const shownLenRef = useRef(isActive ? 0 : content.length);
  const isActiveRef = useRef(isActive);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 在 render 阶段直接同步，确保 interval 回调拿到最新值
  isActiveRef.current = isActive;

  // 内容变化：更新目标 ref；历史消息（从不动画）直接同步 shown
  useEffect(() => {
    targetRef.current = content;
    if (!intervalRef.current && !isActiveRef.current) {
      shownLenRef.current = content.length;
      setShown(content);
    }
  }, [content]);

  // isActive 变为 true 时启动 interval（每个组件只启动一次）
  useEffect(() => {
    if (!isActive || intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      const target = targetRef.current;
      const cur = shownLenRef.current;
      if (cur < target.length) {
        const next = Math.min(cur + 2, target.length);
        shownLenRef.current = next;
        setShown(target.slice(0, next));
      } else if (!isActiveRef.current) {
        // 动画追上 content 且 streaming 已结束 → 优雅停止
        clearInterval(intervalRef.current!);
        intervalRef.current = null;
        setShown(target);
      }
      // cur >= target 但 isActive 仍为 true：等待更多内容，interval 继续
    }, 50);
  }, [isActive]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  return (
    <MarkdownContent content={shown} className={className} showCursor={showCursor} />
  );
};

const AssistantTurnBlockView: React.FC<{
  turn: ConversationTurn;
  showTyping?: boolean;
  isSessionStreaming?: boolean;
}> = ({ turn, showTyping = false, isSessionStreaming = false }) => {
  const visible = getVisibleAssistantItems(turn.assistantItems);

  return (
    <div className="px-4 py-3">
      <div className="max-w-3xl mx-auto">
        {!showTyping && (() => {
          const ts = getAssistantTimestamp(turn);
          return ts ? (
            <div className="mb-1 pl-[40px] text-[11px] text-[#5C5E76]">
              {formatTime(ts)}
            </div>
          ) : null;
        })()}
        <div className="flex items-start gap-3">
          {/* AI 头像 */}
          <div className="shrink-0 w-7 h-7 rounded-[8px] flex items-center justify-center bg-gradient-to-br from-[#3B82F6] to-[#8B5CF6] mt-0.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1C1E2C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="10" rx="2" /><circle cx="12" cy="5" r="2" /><path d="M12 7v4" /><path d="M8 15h.01M12 15h.01M16 15h.01" />
            </svg>
          </div>
          {/* AI 气泡 */}
          <div className="w-fit max-w-[42rem] min-w-0 rounded-2xl rounded-bl-[4px] px-5 py-4 bg-surface border border-border space-y-3">
          {visible.map((item, idx) => {
            if (item.type === 'assistant') {
              if (item.message.metadata?.isThinking) return <ThinkingBlockView key={item.message.id} message={item.message} />;
              const isLastTextItem = !visible.slice(idx + 1).some(
                i => i.type === 'assistant' && !i.message.metadata?.isThinking
              );
              const isActiveStreaming = isSessionStreaming && isLastTextItem;
              return (
                <div key={item.message.id} className="text-content">
                  <StreamingText
                    content={item.message.content}
                    isActive={isActiveStreaming}
                    showCursor={isActiveStreaming}
                    className="prose-sm prose-invert max-w-none"
                  />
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
    </div>
  );
};

const StreamingBar: React.FC<{ messages: CoworkMessage[] }> = ({ messages }) => {
  const resultIds = new Set<string>();
  for (const msg of messages) {
    if (msg.type === 'tool_result' && typeof msg.metadata?.toolUseId === 'string') resultIds.add(msg.metadata.toolUseId);
  }
  let activeTool: string | null = null;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.type === 'tool_use') {
      const id = msg.metadata?.toolUseId;
      if (typeof id === 'string' && !resultIds.has(id)) {
        activeTool = typeof msg.metadata?.toolName === 'string' ? msg.metadata.toolName : '';
        break;
      }
    }
  }

  // 没有正在执行的工具时不渲染
  if (activeTool === null) return null;

  const statusText = activeTool
    ? `${i18nService.t('coworkToolRunning')} ${activeTool}...`
    : i18nService.t('coworkToolRunning');

  return (
    <div className="shrink-0 px-4 animate-fade-in">
      <div className="max-w-3xl mx-auto">
        <div className="h-0.5 rounded-full bg-accent/30 overflow-hidden"><div className="h-full w-1/3 rounded-full bg-accent animate-shimmer" /></div>
        <div className="py-1"><span className="text-xs text-content-secondary">{statusText}</span></div>
      </div>
    </div>
  );
};

const SessionDetail: React.FC<SessionDetailProps> = ({
  onManageSkills, onContinue, onStop, onNavigateHome, isSidebarCollapsed, isCollapsing, onToggleSidebar, onNewChat, updateBadge,
}) => {
  const { currentSession, isStreaming } = useSelector((state: RootState) => state.cowork);
  const skills = useSelector((state: RootState) => state.skill.skills);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastUserMsgRef = useRef<HTMLDivElement>(null);
  const prevMsgLenRef = useRef(0);
  const prevSessionIdRef = useRef<string | null>(null);

  const isMac = window.electron.platform === 'darwin';

  // Header menu state
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);
  const ignoreNextBlurRef = useRef(false);

  void onManageSkills; void updateBadge;

  useEffect(() => {
    if (!isRenaming && currentSession) {
      setRenameValue(currentSession.title);
      ignoreNextBlurRef.current = false;
    }
  }, [isRenaming, currentSession?.title]);

  useEffect(() => {
    if (!isRenaming) return;
    requestAnimationFrame(() => { renameInputRef.current?.focus(); renameInputRef.current?.select(); });
  }, [isRenaming]);

  // Close menu on outside click/escape
  useEffect(() => {
    if (!menuPosition) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node) && !menuButtonRef.current?.contains(e.target as Node)) closeMenu();
    };
    const handleEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenu(); };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => { document.removeEventListener('mousedown', handleClickOutside); document.removeEventListener('keydown', handleEscape); };
  }, [menuPosition]);

  // 用户发送消息时：立即将最后一个用户消息滚到视口顶部，下方空出空间给 AI 回复
  useEffect(() => {
    const msgs = currentSession?.messages;
    const len = msgs?.length ?? 0;
    const sessionId = currentSession?.id ?? null;

    if (sessionId !== prevSessionIdRef.current) {
      prevSessionIdRef.current = sessionId;
      prevMsgLenRef.current = len;
      // 切换会话：滚到最后一条消息底部，跳过末尾空白撑高块
      requestAnimationFrame(() => {
        const container = scrollRef.current;
        if (!container) return;
        const spacerHeight = endRef.current?.offsetHeight ?? 0;
        container.scrollTop = container.scrollHeight - container.clientHeight - spacerHeight;
      });
      return;
    }

    const lastMsg = msgs?.[len - 1];
    if (len > prevMsgLenRef.current && lastMsg?.type === 'user') {
      requestAnimationFrame(() => {
        const containerEl = scrollRef.current;
        const msgEl = lastUserMsgRef.current;
        if (containerEl && msgEl) {
          const msgRect = msgEl.getBoundingClientRect();
          const containerRect = containerEl.getBoundingClientRect();
          containerEl.scrollTop = containerEl.scrollTop + (msgRect.top - containerRect.top) - 16;
        }
      });
    }
    prevMsgLenRef.current = len;
  }, [currentSession?.messages?.length, currentSession?.id]);

  const handleOpenFolder = useCallback(async () => {
    if (!currentSession?.cwd) return;
    try { await window.electron.shell.openPath(currentSession.cwd); } catch (e) { console.error('Failed to open folder:', e); }
  }, [currentSession?.cwd]);

  const openMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (menuPosition) { closeMenu(); return; }
    const rect = menuButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.min(rect.right - 180, window.innerWidth - 188);
    const y = rect.bottom + 4;
    setMenuPosition({ x, y });
    setShowConfirmDelete(false);
  };

  const closeMenu = () => { setMenuPosition(null); setShowConfirmDelete(false); };

  const handleRenameClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentSession) return;
    ignoreNextBlurRef.current = false;
    setIsRenaming(true);
    setRenameValue(currentSession.title);
    setMenuPosition(null);
  };

  const handleRenameSave = async (e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    if (!currentSession) return;
    ignoreNextBlurRef.current = true;
    const next = renameValue.trim();
    if (next && next !== currentSession.title) await coworkService.renameSession(currentSession.id, next);
    setIsRenaming(false);
  };

  const handleRenameCancel = (e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    ignoreNextBlurRef.current = true;
    if (currentSession) setRenameValue(currentSession.title);
    setIsRenaming(false);
  };

  const handleRenameBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (ignoreNextBlurRef.current) { ignoreNextBlurRef.current = false; return; }
    handleRenameSave(e);
  };

  const handleTogglePin = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentSession) return;
    await coworkService.setSessionPinned(currentSession.id, !currentSession.pinned);
    closeMenu();
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowConfirmDelete(true);
    setMenuPosition(null);
  };

  const handleConfirmDelete = async () => {
    if (!currentSession) return;
    await coworkService.deleteSession(currentSession.id);
    setShowConfirmDelete(false);
    onNavigateHome?.();
  };

  const handleExportImage = async (e: React.MouseEvent) => {
    e.stopPropagation();
    closeMenu();
    if (!currentSession) return;
    try {
      const rect = scrollRef.current?.getBoundingClientRect();
      if (!rect) return;
      const captureRect = { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) };
      await coworkService.exportSessionResultImage({ rect: captureRect });
      window.dispatchEvent(new CustomEvent('app:showToast', { detail: i18nService.t('coworkExportImageSuccess') }));
    } catch (err) {
      console.error('Failed to export session image:', err);
      window.dispatchEvent(new CustomEvent('app:showToast', { detail: i18nService.t('coworkExportImageFailed') }));
    }
  };

  const handleResolveFilePath = useCallback((href: string, text: string) => {
    return resolveLocalFilePath(href, text, currentSession?.cwd, currentSession?.executionMode);
  }, [currentSession?.cwd, currentSession?.executionMode]);

  const mapDisplayText = useCallback((value: string): string => {
    if (currentSession?.executionMode !== 'sandbox') return value;
    return mapSandboxGuestPathsInText(value, currentSession?.cwd);
  }, [currentSession?.cwd, currentSession?.executionMode]);

  if (!currentSession) return null;

  const displayItems = buildDisplayItems(currentSession.messages);
  const turns = buildConversationTurns(displayItems);
  const lastTurn = turns[turns.length - 1];
  const pendingAIResponse = lastTurn?.userMessage != null;
  void handleResolveFilePath; void mapDisplayText;

  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Header */}
      <div className="draggable relative flex h-12 items-center justify-between px-4 border-b border-border bg-surface/50 shrink-0">
        <div
          className="flex h-full items-center gap-2 min-w-0"
          style={{
            paddingLeft: isMac ? (isCollapsing ? '128px' : '0px') : (isCollapsing ? '72px' : '0px'),
            transition: 'padding-left 300ms ease-in-out',
          }}
        >
          {isSidebarCollapsed && (
            <div className={`non-draggable absolute inset-y-0 flex items-center gap-1 ${isMac ? 'left-[68px]' : 'left-[16px]'}`}>
              <button type="button" onClick={onToggleSidebar} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>
              </button>
              <button type="button" onClick={onNewChat} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              </button>
            </div>
          )}
          {isRenaming ? (
            <input
              ref={renameInputRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => { if (e.key === 'Enter') handleRenameSave(e); if (e.key === 'Escape') handleRenameCancel(e); }}
              onBlur={handleRenameBlur}
              className="non-draggable min-w-0 max-w-[300px] rounded-lg border border-accent bg-base px-2 py-1 text-sm font-medium text-content focus:outline-none focus:ring-1 focus:ring-accent"
            />
          ) : (
            <h1 className="text-sm font-medium text-content truncate max-w-[360px]">
              {currentSession.title || i18nService.t('coworkNewSession')}
            </h1>
          )}
          {currentSession.executionMode === 'sandbox' && (
            <span className="inline-flex items-center rounded-full bg-success/10 text-success border border-success/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              {i18nService.t('coworkSandboxBadge')}
            </span>
          )}
          {currentSession.executionMode === 'local' && (
            <span className="inline-flex items-center rounded-full bg-warning/10 text-warning border border-warning/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              {i18nService.t('coworkLocalBadge')}
            </span>
          )}
        </div>
        <div className="non-draggable flex items-center gap-1">
          <button type="button" onClick={handleOpenFolder} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm text-content-secondary hover:bg-surface-hover hover:text-content">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z" /></svg>
            <span className="max-w-[120px] truncate text-xs">{currentSession.cwd ? getCompactFolderName(currentSession.cwd, 20) : ''}</span>
          </button>
          <button ref={menuButtonRef} type="button" onClick={openMenu} className="p-1.5 rounded-lg text-content-secondary hover:bg-surface-hover">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" /></svg>
          </button>
        </div>
      </div>

      {/* Floating context menu */}
      {menuPosition && (
        <div ref={menuRef} className="fixed z-50 w-[180px] rounded-lg border border-border-elevated bg-surface-elevated shadow-popover overflow-hidden animate-popover-in" style={{ top: menuPosition.y, left: menuPosition.x }} role="menu">
          <button type="button" onClick={handleRenameClick} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-content hover:bg-accent-bg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
            {i18nService.t('renameConversation')}
          </button>
          <button type="button" onClick={handleTogglePin} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-content hover:bg-accent-bg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 1 1 0 0 0 1-1V4a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v1a1 1 0 0 0 1 1 1 1 0 0 1 1 1z" /></svg>
            {currentSession.pinned ? i18nService.t('coworkUnpinSession') : i18nService.t('coworkPinSession')}
          </button>
          <button type="button" onClick={handleExportImage} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-content hover:bg-accent-bg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" /></svg>
            {i18nService.t('coworkShareSession')}
          </button>
          <div className="h-px bg-border-elevated mx-1" />
          <button type="button" onClick={handleDeleteClick} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-danger hover:bg-danger/10">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
            {i18nService.t('deleteSession')}
          </button>
        </div>
      )}

      {/* Delete confirmation modal */}
      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowConfirmDelete(false)}>
          <div className="w-full max-w-sm mx-4 bg-surface-elevated rounded-2xl shadow-modal overflow-hidden animate-modal-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-5 py-4">
              <div className="p-2 rounded-full bg-danger/10">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-danger">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <h2 className="text-base font-semibold text-content">{i18nService.t('deleteTaskConfirmTitle')}</h2>
            </div>
            <div className="px-5 pb-4"><p className="text-sm text-content-secondary">{i18nService.t('deleteTaskConfirmMessage')}</p></div>
            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-border">
              <button type="button" onClick={() => setShowConfirmDelete(false)} className="px-4 py-2 text-sm font-medium rounded-lg text-content-secondary hover:bg-surface-hover">{i18nService.t('cancel')}</button>
              <button type="button" onClick={handleConfirmDelete} className="px-4 py-2 text-sm font-medium rounded-lg bg-danger hover:bg-danger/90 text-white">{i18nService.t('deleteSession')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto min-h-0 pt-3">
        {turns.map((turn, idx) => {
          const isLast = idx === turns.length - 1;
          const showTyping = isStreaming && isLast && !hasRenderableAssistantContent(turn);
          const showBlock = turn.assistantItems.length > 0 || showTyping;

          const ts = getTurnTimestamp(turn);
          const prevTs = idx > 0 ? getTurnTimestamp(turns[idx - 1]) : null;
          const showDivider = ts !== null && (prevTs === null || !isSameDay(ts, prevTs));

          return (
            <React.Fragment key={turn.id}>
              {showDivider && <DateDivider timestamp={ts} />}
              {turn.userMessage && (
                <div ref={isLast ? lastUserMsgRef : null}>
                  <UserMessageView message={turn.userMessage} skills={skills} />
                </div>
              )}
              {showBlock && <AssistantTurnBlockView turn={turn} showTyping={showTyping} isSessionStreaming={isStreaming && isLast} />}
            </React.Fragment>
          );
        })}
        {turns.length === 0 && isStreaming && (
          <AssistantTurnBlockView turn={{ id: 'streaming-only', userMessage: null, assistantItems: [] }} showTyping />
        )}
        <div ref={endRef} className={pendingAIResponse ? 'min-h-[60vh]' : 'h-20'} />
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

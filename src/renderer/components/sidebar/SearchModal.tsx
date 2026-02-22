import React, { useEffect, useMemo, useRef, useState } from 'react';
import { i18nService } from '../../services/i18n';
import type { CoworkSessionSummary } from '../../types/cowork';

export interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: CoworkSessionSummary[];
  currentSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onTogglePin: (sessionId: string, pinned: boolean) => void;
  onRenameSession: (sessionId: string, title: string) => void;
}

function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return i18nService.t('justNow') || '刚刚';
  if (minutes < 60) return `${minutes}${i18nService.t('minutesAgo') || '分钟前'}`;
  if (hours < 24) return `${hours}${i18nService.t('hoursAgo') || '小时前'}`;
  if (days === 1) return i18nService.t('yesterday') || '昨天';
  if (days < 7) return `${days}${i18nService.t('daysAgo') || '天前'}`;
  return i18nService.t('lastWeek') || '上周';
}

const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  sessions,
  currentSessionId,
  onSelectSession,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.title.toLowerCase().includes(q));
  }, [sessions, searchQuery]);

  // Reset active index when query changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [searchQuery]);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      setIsExiting(false);
      setActiveIndex(-1);
      setSearchQuery('');
      requestAnimationFrame(() => { searchInputRef.current?.focus(); searchInputRef.current?.select(); });
    } else {
      setIsExiting(true);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(i => Math.min(i + 1, filteredSessions.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(i => Math.max(i - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const session = filteredSessions[activeIndex];
        if (session) { void onSelectSession(session.id); onClose(); }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, filteredSessions, activeIndex]);

  // Scroll active item into view
  useEffect(() => {
    if (!listRef.current) return;
    const item = listRef.current.children[activeIndex + 1] as HTMLElement | undefined;
    item?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const handleSelectSession = async (sessionId: string) => {
    await onSelectSession(sessionId);
    onClose();
  };

  if (!isVisible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-start justify-center pt-[120px] transition-colors duration-200 ${isExiting ? 'bg-transparent' : 'bg-black/40'}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-[640px] mx-4 rounded-2xl border border-border-elevated bg-surface shadow-search overflow-hidden ${isExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
        onAnimationEnd={() => {
          if (isExiting) {
            setIsVisible(false);
            setIsExiting(false);
            setSearchQuery('');
            setActiveIndex(0);
            onClose();
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label={i18nService.t('search')}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input row */}
        <div className="flex items-center gap-3 px-5 h-[56px] border-b border-border">
          <svg
            width="20" height="20" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round"
            className="shrink-0 text-accent"
          >
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={i18nService.t('searchConversations')}
            className="flex-1 bg-transparent text-[15px] text-content placeholder-content-tertiary focus:outline-none"
          />
          <div className="shrink-0 w-8 h-6 flex items-center justify-center rounded-[6px] bg-surface-elevated border border-border-elevated text-[10px] font-medium text-content-tertiary">
            Esc
          </div>
        </div>

        {/* Results */}
        <div ref={listRef} className="p-2 max-h-[60vh] overflow-y-auto">
          {filteredSessions.length === 0 ? (
            <div className="py-10 text-center text-sm text-content-secondary">
              {i18nService.t('searchNoResults')}
            </div>
          ) : (
            <>
              <div className="px-[14px] pt-2 pb-1">
                <span className="text-[11px] font-semibold tracking-[0.8px] text-content-tertiary">
                  {i18nService.t('coworkHistory') || '历史对话'}
                </span>
              </div>
              {filteredSessions.map((session, idx) => {
                const isActive = idx === activeIndex;
                const isCurrent = session.id === currentSessionId;
                return (
                  <div
                    key={session.id}
                    className={`h-[52px] px-[14px] flex items-center gap-3 rounded-lg cursor-pointer ${
                      isActive ? 'bg-accent-bg' : isCurrent ? 'bg-accent-bg' : 'hover:bg-surface-hover'
                    }`}
                    onClick={() => handleSelectSession(session.id)}
                    onMouseEnter={() => setActiveIndex(idx)}
                  >
                    {/* Message icon */}
                    <svg
                      width="16" height="16" viewBox="0 0 24 24"
                      fill="none" stroke="currentColor" strokeWidth="2"
                      strokeLinecap="round" strokeLinejoin="round"
                      className={`shrink-0 ${isActive || isCurrent ? 'text-accent' : 'text-content-tertiary'}`}
                    >
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    {/* Title */}
                    <span className={`flex-1 text-[13px] truncate ${
                      isActive || isCurrent ? 'font-medium text-content' : 'text-content-secondary'
                    }`}>
                      {session.title}
                    </span>
                    {/* Time */}
                    <span className="shrink-0 text-[11px] text-content-tertiary">
                      {formatRelativeTime(session.updatedAt)}
                    </span>
                    {/* Enter icon on active */}
                    {isActive && (
                      <svg
                        width="14" height="14" viewBox="0 0 24 24"
                        fill="none" stroke="currentColor" strokeWidth="2"
                        strokeLinecap="round" strokeLinejoin="round"
                        className="shrink-0 text-accent"
                      >
                        <polyline points="9 10 4 15 9 20" /><path d="M20 4v7a4 4 0 0 1-4 4H4" />
                      </svg>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 h-[44px] border-t border-border text-[11px] text-content-tertiary">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 flex items-center justify-center rounded bg-surface-elevated border border-border-elevated text-[10px]">↑</div>
              <div className="w-5 h-5 flex items-center justify-center rounded bg-surface-elevated border border-border-elevated text-[10px]">↓</div>
              <span>{i18nService.t('navigate') || '导航'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 flex items-center justify-center rounded bg-surface-elevated border border-border-elevated text-[10px]">↵</div>
              <span>{i18nService.t('artifactOpen')}</span>
            </div>
          </div>
          <span>
            {filteredSessions.length} {i18nService.t('conversationCount') || '条对话'}
          </span>
        </div>
      </div>
    </div>
  );
};

export default SearchModal;

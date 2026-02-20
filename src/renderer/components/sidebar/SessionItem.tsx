import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CoworkSessionSummary, CoworkSessionStatus } from '../../types/cowork';
import { i18nService } from '../../services/i18n';

export interface SessionItemProps {
  session: CoworkSessionSummary;
  hasUnread: boolean;
  isActive: boolean;
  index: number;
  onSelect: () => void;
  onDelete: () => void;
  onTogglePin: (pinned: boolean) => void;
  onRename: (title: string) => void;
}

const STATUS_KEYS: Record<CoworkSessionStatus, string> = {
  idle: 'coworkStatusIdle',
  running: 'coworkStatusRunning',
  completed: 'coworkStatusCompleted',
  error: 'coworkStatusError',
};

function formatRelativeTime(timestamp: number): { compact: string; full: string } {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return { compact: 'now', full: i18nService.t('justNow') };
  if (minutes < 60) return { compact: `${minutes}m`, full: `${minutes} ${i18nService.t('minutesAgo')}` };
  if (hours < 24) return { compact: `${hours}h`, full: `${hours} ${i18nService.t('hoursAgo')}` };
  if (days === 1) return { compact: '1d', full: i18nService.t('yesterday') };
  return { compact: `${days}d`, full: `${days} ${i18nService.t('daysAgo')}` };
}

const SessionItem: React.FC<SessionItemProps> = ({
  session, hasUnread, isActive, index, onSelect, onDelete, onTogglePin, onRename,
}) => {
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(session.title);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const actionButtonRef = useRef<HTMLButtonElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const ignoreNextBlurRef = useRef(false);

  useEffect(() => {
    if (!isRenaming) {
      setRenameValue(session.title);
      ignoreNextBlurRef.current = false;
    }
  }, [isRenaming, session.title]);

  const calculateMenuPosition = (height: number) => {
    const rect = actionButtonRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const menuWidth = 160;
    const padding = 8;
    const x = Math.min(Math.max(padding, rect.right - menuWidth), window.innerWidth - menuWidth - padding);
    const y = Math.min(rect.bottom + 4, window.innerHeight - height - padding);
    return { x, y };
  };

  const openMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRenaming) return;
    if (menuPosition) { closeMenu(); return; }
    const position = calculateMenuPosition(120);
    if (position) setMenuPosition(position);
    setShowConfirmDelete(false);
  };

  const closeMenu = () => { setMenuPosition(null); setShowConfirmDelete(false); };

  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    onTogglePin(!session.pinned);
    closeMenu();
  };

  const handleRenameClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    ignoreNextBlurRef.current = false;
    setIsRenaming(true);
    setRenameValue(session.title);
    setMenuPosition(null);
  };

  const handleRenameSave = (e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    ignoreNextBlurRef.current = true;
    const nextTitle = renameValue.trim();
    if (nextTitle && nextTitle !== session.title) onRename(nextTitle);
    setIsRenaming(false);
  };

  const handleRenameCancel = (e?: React.MouseEvent | React.KeyboardEvent) => {
    e?.stopPropagation();
    ignoreNextBlurRef.current = true;
    setRenameValue(session.title);
    setIsRenaming(false);
  };

  const handleRenameBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    if (ignoreNextBlurRef.current) { ignoreNextBlurRef.current = false; return; }
    handleRenameSave(event);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowConfirmDelete(true);
    setMenuPosition(null);
  };

  const handleConfirmDelete = () => { onDelete(); setShowConfirmDelete(false); };
  const handleCancelDelete = (e?: React.MouseEvent) => { e?.stopPropagation(); setShowConfirmDelete(false); };

  // Close menu on outside click / escape / scroll
  useEffect(() => {
    if (!menuPosition) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !actionButtonRef.current?.contains(target)) closeMenu();
    };
    const handleEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') closeMenu(); };
    const handleScroll = () => closeMenu();
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [menuPosition]);

  // Recalculate menu position on confirm toggle
  useEffect(() => {
    if (!menuPosition) return;
    const menuHeight = showConfirmDelete ? 112 : 120;
    const position = calculateMenuPosition(menuHeight);
    if (position && (position.x !== menuPosition.x || position.y !== menuPosition.y)) setMenuPosition(position);
  }, [menuPosition, showConfirmDelete]);

  // Focus rename input
  useEffect(() => {
    if (!isRenaming) return;
    requestAnimationFrame(() => { renameInputRef.current?.focus(); renameInputRef.current?.select(); });
  }, [isRenaming]);

  const relativeTime = formatRelativeTime(session.updatedAt);
  const showRunning = session.status === 'running';
  const showUnread = !showRunning && hasUnread;

  const menuItems = useMemo(() => [
    { key: 'pin', label: session.pinned ? i18nService.t('coworkUnpinSession') : i18nService.t('coworkPinSession'), onClick: handleTogglePin },
    { key: 'rename', label: i18nService.t('renameConversation'), onClick: handleRenameClick },
    { key: 'delete', label: i18nService.t('deleteSession'), onClick: handleDeleteClick, danger: true },
  ], [session.pinned]);

  return (
    <div
      onClick={() => { if (isRenaming) return; closeMenu(); onSelect(); }}
      className={`group relative flex items-center gap-2 rounded-lg h-[38px] px-2.5 cursor-pointer animate-list-item-in ${
        isActive ? 'bg-accent-bg' : 'hover:bg-surface-hover'
      }`}
      style={{ '--stagger': index } as React.CSSProperties}
    >
      {/* Icon */}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${isActive ? 'text-accent' : 'text-content-tertiary'}`}>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>

      {/* Title / Rename input */}
      {isRenaming ? (
        <input
          ref={renameInputRef}
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => { if (e.key === 'Enter') handleRenameSave(e); if (e.key === 'Escape') handleRenameCancel(e); }}
          onBlur={handleRenameBlur}
          className="flex-1 min-w-0 rounded-md border border-accent bg-base px-1.5 py-0.5 text-[13px] font-medium text-content focus:outline-none focus:ring-1 focus:ring-accent"
        />
      ) : (
        <span
          className={`flex-1 min-w-0 truncate text-[13px] ${isActive ? 'font-medium text-content' : 'text-content-secondary'}`}
          title={`${session.title} · ${relativeTime.full} · ${i18nService.t(STATUS_KEYS[session.status])}`}
        >
          {session.title}
        </span>
      )}

      {/* Status indicators */}
      {(showRunning || showUnread) && (
        <span className={`w-2 h-2 rounded-full bg-accent shrink-0 ${showRunning ? 'animate-pulse' : ''}`} />
      )}

      {/* More button (hover) */}
      <button
        ref={actionButtonRef}
        onClick={openMenu}
        className={`shrink-0 w-6 h-6 flex items-center justify-center rounded text-content-tertiary hover:text-content-secondary ${
          isRenaming ? 'hidden' : session.pinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />
        </svg>
      </button>

      {/* Context menu */}
      {menuPosition && (
        <div
          ref={menuRef}
          className="fixed z-50 w-40 rounded-lg border border-border-elevated bg-surface-elevated shadow-popover overflow-hidden animate-popover-in"
          style={{ top: menuPosition.y, left: menuPosition.x }}
          role="menu"
        >
          {menuItems.map((item) => (
            <React.Fragment key={item.key}>
              {item.danger && <div className="h-px bg-border-elevated mx-1" />}
              <button
                type="button"
                onClick={item.onClick}
                className={`w-full flex items-center gap-2 px-2.5 h-[34px] text-[13px] rounded-md mx-0.5 ${
                  item.danger ? 'text-danger hover:bg-danger/10' : 'text-content hover:bg-accent-bg'
                }`}
                style={{ width: 'calc(100% - 4px)' }}
              >
                {item.label}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Delete confirmation modal */}
      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={handleCancelDelete}>
          <div className="w-full max-w-sm mx-4 bg-surface-elevated rounded-2xl shadow-modal overflow-hidden animate-modal-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-5 py-4">
              <div className="p-2 rounded-full bg-danger/10">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-danger">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <h2 className="text-base font-semibold text-content">{i18nService.t('deleteTaskConfirmTitle')}</h2>
            </div>
            <div className="px-5 pb-4">
              <p className="text-sm text-content-secondary">{i18nService.t('deleteTaskConfirmMessage')}</p>
            </div>
            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-border">
              <button onClick={handleCancelDelete} className="px-4 py-2 text-sm font-medium rounded-lg text-content-secondary hover:bg-surface-hover">
                {i18nService.t('cancel')}
              </button>
              <button onClick={handleConfirmDelete} className="px-4 py-2 text-sm font-medium rounded-lg bg-danger hover:bg-danger/90 text-white">
                {i18nService.t('deleteSession')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SessionItem;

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
  const [showMenu, setShowMenu] = useState(false);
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

  const openMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRenaming) return;
    if (showMenu) { setShowMenu(false); setShowConfirmDelete(false); return; }
    setShowMenu(true);
    setShowConfirmDelete(false);
  };

  const handleActionButtonMouseEnter = () => {
    if (isRenaming || showMenu) return;
    setShowMenu(true);
    setShowConfirmDelete(false);
  };

  const handleContainerMouseLeave = (e: React.MouseEvent) => {
    const relatedTarget = e.relatedTarget as Node;
    if (menuRef.current?.contains(relatedTarget)) return;
    closeMenu();
  };

  const closeMenu = () => { setShowMenu(false); setShowConfirmDelete(false); };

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
    setShowMenu(false);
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
    setShowMenu(false);
  };

  const handleConfirmDelete = () => { onDelete(); setShowConfirmDelete(false); };
  const handleCancelDelete = (e?: React.MouseEvent) => { e?.stopPropagation(); setShowConfirmDelete(false); };

  // Close menu on outside click / escape
  useEffect(() => {
    if (!showMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !actionButtonRef.current?.contains(target)) closeMenu();
    };
    const handleEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') closeMenu(); };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showMenu]);

  // Focus rename input
  useEffect(() => {
    if (!isRenaming) return;
    requestAnimationFrame(() => { renameInputRef.current?.focus(); renameInputRef.current?.select(); });
  }, [isRenaming]);

  const relativeTime = formatRelativeTime(session.updatedAt);
  const showRunning = session.status === 'running';
  const showUnread = !showRunning && hasUnread;

  const menuItems = useMemo(() => [
    {
      key: 'pin',
      label: session.pinned ? i18nService.t('coworkUnpinSession') : i18nService.t('coworkPinSession'),
      onClick: handleTogglePin,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-content-secondary">
          <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5v6h2v-6h5v-2l-2-2z" />
        </svg>
      ),
    },
    {
      key: 'rename',
      label: i18nService.t('renameConversation'),
      onClick: handleRenameClick,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-content-secondary">
          <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
          <path d="m15 5 4 4"/>
        </svg>
      ),
    },
    {
      key: 'delete',
      label: i18nService.t('deleteSession'),
      onClick: handleDeleteClick,
      danger: true,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
          <line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
        </svg>
      ),
    },
  ], [session.pinned]);

  return (
    <div
      onClick={() => { if (isRenaming) return; closeMenu(); onSelect(); }}
      onMouseLeave={handleContainerMouseLeave}
      className={`group relative flex items-center gap-2 rounded-lg h-[38px] px-2.5 cursor-pointer animate-list-item-in ${
        showMenu ? 'z-10' : ''
      } ${isActive ? 'bg-accent-bg' : 'hover:bg-surface-hover'}`}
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

      {/* More button — pin icon for pinned sessions, ... on hover */}
      <button
        ref={actionButtonRef}
        onClick={openMenu}
        onMouseEnter={handleActionButtonMouseEnter}
        className={`relative shrink-0 w-6 h-6 flex items-center justify-center rounded ${
          isRenaming
            ? 'hidden'
            : session.pinned
              ? 'opacity-100 hover:bg-surface-hover'
              : 'opacity-0 group-hover:opacity-100 text-content-tertiary hover:text-content-secondary'
        }`}
      >
        {/* Pin icon: visible when pinned, fades out on group-hover */}
        {session.pinned && (
          <span className="absolute inset-0 flex items-center justify-center text-accent group-hover:opacity-0 pointer-events-none">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5v6h2v-6h5v-2l-2-2z" />
            </svg>
          </span>
        )}
        {/* ... icon: always visible on hover */}
        <span className={`flex items-center justify-center text-content-tertiary ${session.pinned ? 'opacity-0 group-hover:opacity-100' : ''}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />
          </svg>
        </span>
      </button>

      {/* Context menu — absolute positioned relative to session item */}
      {showMenu && (
        <div
          ref={menuRef}
          onMouseLeave={closeMenu}
          className="absolute z-50 right-0 top-full w-40 rounded-lg border border-border-elevated bg-surface-elevated shadow-popover overflow-hidden animate-popover-in"
          role="menu"
        >
          {menuItems.map((item) => (
            <React.Fragment key={item.key}>
              {item.danger && <div className="h-px bg-border-elevated mx-1" />}
              <button
                type="button"
                onClick={item.onClick}
                className={`w-full flex items-center gap-2 px-2.5 h-[34px] text-[13px] rounded-md mx-0.5 ${
                  item.danger ? 'text-danger hover:bg-danger-bg' : 'text-content hover:bg-accent-bg'
                }`}
                style={{ width: 'calc(100% - 4px)' }}
              >
                {item.icon}
                {item.label}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Delete confirmation modal */}
      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80" onClick={handleCancelDelete}>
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

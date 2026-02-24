import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CoworkSessionSummary } from '../../types/cowork';
import { i18nService } from '../../services/i18n';

export interface SessionItemProps {
  session: CoworkSessionSummary;
  isActive: boolean;
  index: number;
  onSelect: () => void;
  onDelete: () => void;
  onTogglePin: (pinned: boolean) => void;
  onRename: (title: string) => void;
}

function getStatusMeta(session: CoworkSessionSummary): { label: string; className: string } | null {
  if (session.status === 'running') return { label: i18nService.t('coworkStatusRunning'), className: 'text-accent' };
  if (session.status === 'error') return { label: i18nService.t('coworkStatusError'), className: 'text-danger' };
  if (session.pinned) return { label: i18nService.t('coworkStatusPinned'), className: 'text-accent-light' };
  if (session.status === 'completed') return { label: i18nService.t('coworkStatusCompleted'), className: 'text-success' };
  return null;
}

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
  session, isActive, index, onSelect, onDelete, onTogglePin, onRename,
}) => {
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [confirmDeleteExiting, setConfirmDeleteExiting] = useState(false);
  const shouldDeleteRef = useRef(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(session.title);
  const [showMenu, setShowMenu] = useState(false);
  const [isMenuClosing, setIsMenuClosing] = useState(false);
  const pendingShowRafRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const actionButtonRef = useRef<HTMLButtonElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const ignoreNextBlurRef = useRef(false);

  useEffect(() => {
    return () => {
      if (pendingShowRafRef.current !== null) cancelAnimationFrame(pendingShowRafRef.current);
    };
  }, []);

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
    if (pendingShowRafRef.current !== null) return;
    pendingShowRafRef.current = requestAnimationFrame(() => {
      pendingShowRafRef.current = null;
      if (actionButtonRef.current?.matches(':hover')) {
        setShowMenu(true);
        setShowConfirmDelete(false);
      }
    });
  };

  const handleActionButtonMouseLeave = () => {
    if (pendingShowRafRef.current !== null) {
      cancelAnimationFrame(pendingShowRafRef.current);
      pendingShowRafRef.current = null;
    }
  };

  const handleContainerMouseLeave = (e: React.MouseEvent) => {
    const relatedTarget = e.relatedTarget as Node;
    if (menuRef.current?.contains(relatedTarget)) return;
    closeMenu();
  };

  const closeMenu = () => {
    if (!showMenu && !isMenuClosing) return;
    setIsMenuClosing(true);
  };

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
    shouldDeleteRef.current = false;
    setConfirmDeleteExiting(false);
    setShowConfirmDelete(true);
    setShowMenu(false);
  };

  const handleConfirmDelete = () => {
    shouldDeleteRef.current = true;
    setConfirmDeleteExiting(true);
  };

  const handleCancelDelete = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    shouldDeleteRef.current = false;
    setConfirmDeleteExiting(true);
  };

  const handleConfirmModalAnimationEnd = () => {
    if (!confirmDeleteExiting) return;
    if (shouldDeleteRef.current) onDelete();
    setShowConfirmDelete(false);
    setConfirmDeleteExiting(false);
    shouldDeleteRef.current = false;
  };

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
  const statusMeta = getStatusMeta(session);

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
      className={`group relative flex items-start gap-2 rounded-lg h-[52px] px-2.5 py-[8px] cursor-pointer animate-list-item-in ${
        (showMenu || isMenuClosing) ? 'z-10' : ''
      } ${isActive ? 'bg-accent-bg' : 'hover:bg-surface-hover'}`}
      style={{ '--stagger': index } as React.CSSProperties}
    >
      {/* Icon */}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 mt-[4px] ${isActive ? 'text-accent' : 'text-content-tertiary'}`}>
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
          className="flex-1 min-w-0 rounded-md border border-accent bg-base px-1.5 py-0.5 text-[12px] font-medium text-content focus:outline-none focus:ring-1 focus:ring-accent"
        />
      ) : (
        <div className="flex-1 min-w-0 flex flex-col gap-[3px]">
          <span className={`truncate text-[12px] ${isActive ? 'font-medium text-content' : 'text-content-secondary'}`}>
            {session.title}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-content-tertiary">{relativeTime.full}</span>
            {statusMeta && (
              <>
                <span className="w-[3px] h-[3px] rounded-full bg-content-tertiary shrink-0" />
                <span className={`text-[10px] font-medium ${statusMeta.className}`}>{statusMeta.label}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* More button — pin icon for pinned sessions, ... on hover */}
      <button
        ref={actionButtonRef}
        onClick={openMenu}
        onMouseEnter={handleActionButtonMouseEnter}
        onMouseLeave={handleActionButtonMouseLeave}
        className={`relative shrink-0 w-6 h-6 flex items-center justify-center rounded self-center ${
          isRenaming
            ? 'hidden'
            : session.pinned
              ? 'opacity-100 hover:bg-surface-hover'
              : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto text-content-tertiary hover:text-content-secondary'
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
      {(showMenu || isMenuClosing) && (
        <div
          ref={menuRef}
          onMouseLeave={closeMenu}
          onAnimationEnd={() => {
            if (isMenuClosing) {
              setShowMenu(false);
              setIsMenuClosing(false);
              setShowConfirmDelete(false);
            }
          }}
          className={`absolute z-50 right-0 top-full w-40 rounded-lg border border-border-elevated bg-surface-elevated shadow-popover overflow-hidden ${isMenuClosing ? 'animate-popover-out' : 'animate-popover-in'}`}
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

      {/* Delete confirmation modal — rendered via portal to escape GPU compositor layer stacking context */}
      {showConfirmDelete && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80" onClick={handleCancelDelete}>
          <div
            className={`w-[360px] bg-surface rounded-[14px] shadow-modal ${confirmDeleteExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
            onClick={(e) => e.stopPropagation()}
            onAnimationEnd={handleConfirmModalAnimationEnd}
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-6 py-5">
              <div className="w-9 h-9 rounded-full bg-danger-bg flex items-center justify-center shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-danger">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                  <path d="M12 9v4"/><path d="M12 17h.01"/>
                </svg>
              </div>
              <div className="flex flex-col gap-0.5">
                <h2 className="text-[15px] font-semibold text-content">{i18nService.t('deleteTaskConfirmTitle')}</h2>
                <p className="text-xs text-content-secondary">{i18nService.t('deleteCannotUndo')}</p>
              </div>
            </div>
            {/* Divider */}
            <div className="h-px bg-border" />
            {/* Body */}
            <div className="px-6 py-4">
              <p className="text-[13px] text-content-secondary leading-relaxed">{i18nService.t('deleteTaskConfirmMessage')}</p>
            </div>
            {/* Divider */}
            <div className="h-px bg-border" />
            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4">
              <button onClick={handleCancelDelete} className="h-9 px-4 text-[13px] font-medium rounded-lg bg-surface-hover border border-border-elevated text-content-secondary hover:bg-border-elevated">
                {i18nService.t('cancel')}
              </button>
              <button onClick={handleConfirmDelete} className="h-9 px-4 flex items-center gap-1.5 text-[13px] font-semibold rounded-lg bg-danger hover:opacity-90 text-white">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                  <line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
                </svg>
                {i18nService.t('deleteSession')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default SessionItem;

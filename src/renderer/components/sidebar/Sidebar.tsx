import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { coworkService } from '../../services/cowork';
import { i18nService } from '../../services/i18n';
import NavItem from './NavItem';
import SessionList from './SessionList';
import SearchModal from './SearchModal';
import ConnectorIcon from '../icons/ConnectorIcon';
import type { MainView } from '../../App';

export interface SidebarProps {
  onShowSettings: () => void;
  activeView: MainView;
  onShowSkills: () => void;
  onShowCowork: () => void;
  onShowScheduledTasks: () => void;
  onShowMcp: () => void;
  onNewChat: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onCollapsed?: () => void;
  updateBadge?: React.ReactNode;
}

const Sidebar: React.FC<SidebarProps> = ({
  onShowSettings,
  activeView,
  onShowSkills,
  onShowCowork,
  onShowScheduledTasks,
  onShowMcp,
  onNewChat,
  isCollapsed,
  onToggleCollapse,
  onCollapsed,
  updateBadge,
}) => {
  const sessions = useSelector((state: RootState) => state.cowork.sessions);
  const currentSessionId = useSelector((state: RootState) => state.cowork.currentSessionId);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const isMac = window.electron.platform === 'darwin';

  useEffect(() => {
    const handleSearch = () => {
      onShowCowork();
      setIsSearchOpen(true);
    };
    window.addEventListener('cowork:shortcut:search', handleSearch);
    return () => window.removeEventListener('cowork:shortcut:search', handleSearch);
  }, [onShowCowork]);

  useEffect(() => {
    if (isCollapsed) setIsSearchOpen(false);
  }, [isCollapsed]);

  const handleSelectSession = async (sessionId: string) => {
    onShowCowork();
    await coworkService.loadSession(sessionId);
  };

  const handleDeleteSession = async (sessionId: string) => {
    await coworkService.deleteSession(sessionId);
  };

  const handleTogglePin = async (sessionId: string, pinned: boolean) => {
    await coworkService.setSessionPinned(sessionId, pinned);
  };

  const handleRenameSession = async (sessionId: string, title: string) => {
    await coworkService.renameSession(sessionId, title);
  };

  return (
    <aside
      className={`shrink-0 bg-sidebar flex flex-col sidebar-transition overflow-hidden border-r border-border ${
        isCollapsed ? 'w-0 sidebar-collapsed' : 'w-60'
      }`}
      onTransitionEnd={(e) => {
        if (e.propertyName === 'width' && isCollapsed) onCollapsed?.();
      }}
    >
      <div className={`sidebar-content h-full flex flex-col ${isCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        {/* Traffic light area + toggle */}
        <div className="draggable shrink-0 flex items-center justify-between px-3" style={{ height: 52, paddingTop: isMac ? 0 : 8 }}>
          <div className={isMac ? 'pl-[68px]' : ''}>
            {updateBadge}
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="non-draggable h-8 w-8 flex items-center justify-center rounded-lg text-content-tertiary hover:text-content-secondary hover:bg-surface-hover"
            aria-label={isCollapsed ? i18nService.t('expand') : i18nService.t('collapse')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 3v18" />
            </svg>
          </button>
        </div>

        {/* Action buttons: New Chat + Search */}
        <div className="px-3 flex gap-1.5" style={{ paddingTop: 4, paddingBottom: 12 }}>
          <button
            type="button"
            onClick={onNewChat}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-lg h-9 text-xs font-medium text-accent-light bg-accent-bg border border-accent-border hover:bg-accent-bg-hover"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {i18nService.t('newChat')}
          </button>
          <button
            type="button"
            onClick={() => { onShowCowork(); setIsSearchOpen(true); }}
            className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg bg-surface border border-border text-content-secondary hover:text-content hover:bg-surface-hover"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>
        </div>

        {/* Nav section */}
        <div className="px-3 space-y-0.5">
          <NavItem
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
              </svg>
            }
            label={i18nService.t('scheduledTasks')}
            isActive={activeView === 'scheduledTasks'}
            onClick={() => { setIsSearchOpen(false); onShowScheduledTasks(); }}
          />
          <NavItem
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.315 8.685a.98.98 0 0 1 .836-.276c.47.07.802.48.968.925a2.501 2.501 0 1 0 3.214-3.214c-.446-.166-.855-.497-.925-.968a.979.979 0 0 1 .276-.837l1.61-1.61A2.404 2.404 0 0 1 12 2c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.969a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" />
              </svg>
            }
            label={i18nService.t('skills')}
            isActive={activeView === 'skills'}
            onClick={() => { setIsSearchOpen(false); onShowSkills(); }}
          />
          <NavItem
            icon={<ConnectorIcon className="h-4 w-4" />}
            label={i18nService.t('mcpServers')}
            isActive={activeView === 'mcp'}
            onClick={() => { setIsSearchOpen(false); onShowMcp(); }}
          />
        </div>

        {/* Divider */}
        <div className="mx-3 my-0 h-px bg-border" />

        {/* History label */}
        <div className="px-4 pt-3 pb-1.5">
          <span className="text-[11px] font-medium text-content-tertiary tracking-wide">
            {i18nService.t('coworkHistory')}
          </span>
        </div>

        {/* Session list */}
        <div className="flex-1 overflow-y-auto px-3 pb-2">
          <SessionList
            sessions={sessions}
            currentSessionId={currentSessionId}
            onSelectSession={handleSelectSession}
            onDeleteSession={handleDeleteSession}
            onTogglePin={handleTogglePin}
            onRenameSession={handleRenameSession}
          />
        </div>

        {/* Divider */}
        <div className="mx-3 h-px bg-border" />

        {/* Settings */}
        <div className="px-3 py-2">
          <button
            type="button"
            onClick={onShowSettings}
            className="w-full flex items-center gap-2.5 rounded-lg px-2.5 h-9 text-[13px] text-content-secondary hover:text-content hover:bg-surface-hover"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            {i18nService.t('settings')}
          </button>
        </div>
      </div>

      {/* Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onTogglePin={handleTogglePin}
        onRenameSession={handleRenameSession}
      />
    </aside>
  );
};

export default Sidebar;

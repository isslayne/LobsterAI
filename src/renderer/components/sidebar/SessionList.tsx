import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import type { CoworkSessionSummary } from '../../types/cowork';
import { i18nService } from '../../services/i18n';
import SessionItem from './SessionItem';

export interface SessionListProps {
  sessions: CoworkSessionSummary[];
  currentSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onTogglePin: (sessionId: string, pinned: boolean) => void;
  onRenameSession: (sessionId: string, title: string) => void;
}

const SessionList: React.FC<SessionListProps> = ({
  sessions,
  currentSessionId,
  onSelectSession,
  onDeleteSession,
  onTogglePin,
  onRenameSession,
}) => {
  const unreadSessionIds = useSelector((state: RootState) => state.cowork.unreadSessionIds);
  const unreadSet = useMemo(() => new Set(unreadSessionIds), [unreadSessionIds]);

  const sortedSessions = useMemo(() => {
    const byRecent = (a: CoworkSessionSummary, b: CoworkSessionSummary) => {
      if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
      return b.createdAt - a.createdAt;
    };
    const pinned = sessions.filter((s) => s.pinned).sort(byRecent);
    const unpinned = sessions.filter((s) => !s.pinned).sort(byRecent);
    return [...pinned, ...unpinned];
  }, [sessions]);

  if (sessions.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-content-secondary">
        {i18nService.t('coworkNoSessions')}
      </div>
    );
  }

  return (
    <div className="space-y-px">
      {sortedSessions.map((session, index) => (
        <SessionItem
          key={session.id}
          session={session}
          hasUnread={unreadSet.has(session.id)}
          isActive={session.id === currentSessionId}
          index={Math.min(index, 9)}
          onSelect={() => onSelectSession(session.id)}
          onDelete={() => onDeleteSession(session.id)}
          onTogglePin={(pinned) => onTogglePin(session.id, pinned)}
          onRename={(title) => onRenameSession(session.id, title)}
        />
      ))}
    </div>
  );
};

export default SessionList;

import { useEffect } from 'react';
import { configService } from '../services/config';
import { defaultConfig } from '../config';
import { matchesShortcut } from '../services/shortcuts';

export interface GlobalShortcutHandlers {
  onNewChat: () => void;
  onShowSettings: () => void;
  onViewSession: (sessionId: string) => void;
}

function isShortcutInputActive(): boolean {
  const activeElement = document.activeElement;
  if (!(activeElement instanceof HTMLElement)) return false;
  return activeElement.dataset.shortcutInput === 'true';
}

export function useGlobalShortcuts(handlers: GlobalShortcutHandlers): void {
  const { onNewChat, onShowSettings, onViewSession } = handlers;

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || isShortcutInputActive()) return;

      const { shortcuts } = configService.getConfig();
      const activeShortcuts = {
        ...defaultConfig.shortcuts,
        ...(shortcuts ?? {}),
      };

      if (matchesShortcut(event, activeShortcuts.newChat)) {
        event.preventDefault();
        onNewChat();
        return;
      }

      if (matchesShortcut(event, activeShortcuts.search)) {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent('cowork:shortcut:search'));
        return;
      }

      if (matchesShortcut(event, activeShortcuts.settings)) {
        event.preventDefault();
        onShowSettings();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onNewChat, onShowSettings]);

  // Tray menu: open settings
  useEffect(() => {
    const unsubscribe = window.electron.ipcRenderer.on('app:openSettings', () => {
      onShowSettings();
    });
    return unsubscribe;
  }, [onShowSettings]);

  // Tray menu: new task
  useEffect(() => {
    const unsubscribe = window.electron.ipcRenderer.on('app:newTask', () => {
      onNewChat();
    });
    return unsubscribe;
  }, [onNewChat]);

  // Scheduled task: view session
  useEffect(() => {
    const handleViewSession = (event: Event) => {
      const { sessionId } = (event as CustomEvent).detail;
      if (sessionId) {
        onViewSession(sessionId);
      }
    };
    window.addEventListener('scheduledTask:viewSession', handleViewSession);
    return () => window.removeEventListener('scheduledTask:viewSession', handleViewSession);
  }, [onViewSession]);
}

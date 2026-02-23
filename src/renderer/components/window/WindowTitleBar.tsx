import React, { useEffect, useState } from 'react';

type WindowState = {
  isMaximized: boolean;
  isFullscreen: boolean;
  isFocused: boolean;
};

const DEFAULT_STATE: WindowState = { isMaximized: false, isFullscreen: false, isFocused: true };

const WindowTitleBar: React.FC = () => {
  const [state, setState] = useState<WindowState>(DEFAULT_STATE);

  useEffect(() => {
    let disposed = false;
    window.electron.window.isMaximized().then((isMaximized) => {
      if (!disposed) setState((prev) => ({ ...prev, isMaximized }));
    }).catch(() => {});

    const unsubscribe = window.electron.window.onStateChanged((nextState) => {
      setState(nextState);
    });

    return () => { disposed = true; unsubscribe(); };
  }, []);

  if (window.electron.platform !== 'win32') return null;

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    window.electron.window.showSystemMenu({ x: event.clientX, y: event.clientY });
  };

  return (
    <div
      className={`non-draggable absolute top-0 right-0 z-[55] flex h-12 items-center gap-0.5 transition-opacity ${!state.isFocused ? 'opacity-70' : 'opacity-100'}`}
      onDoubleClick={() => { if (!state.isFullscreen) window.electron.window.toggleMaximize(); }}
      onContextMenu={handleContextMenu}
    >
      {/* Minimize */}
      <button
        type="button"
        onClick={() => window.electron.window.minimize()}
        className="non-draggable h-8 w-8 inline-flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover transition-colors"
        aria-label="Minimize"
        title="Minimize"
      >
        <svg viewBox="0 0 12 12" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <path d="M2 6h8" />
        </svg>
      </button>

      {/* Maximize / Restore */}
      <button
        type="button"
        onClick={() => window.electron.window.toggleMaximize()}
        className="non-draggable h-8 w-8 inline-flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover transition-colors"
        aria-label={state.isMaximized ? 'Restore' : 'Maximize'}
        title={state.isMaximized ? 'Restore' : 'Maximize'}
      >
        {state.isMaximized ? (
          <svg viewBox="0 0 12 12" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
            <path d="M4 2h6.5v6.5" /><path d="M1.5 4h7v7h-7z" />
          </svg>
        ) : (
          <svg viewBox="0 0 12 12" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
            <path d="M2 2h8v8H2z" />
          </svg>
        )}
      </button>

      {/* Close */}
      <button
        type="button"
        onClick={() => window.electron.window.close()}
        className="non-draggable h-8 w-8 inline-flex items-center justify-center rounded-lg text-content-secondary hover:bg-red-500 hover:text-white transition-colors"
        aria-label="Close"
        title="Close"
      >
        <svg viewBox="0 0 12 12" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <path d="M3 3l6 6M9 3L3 9" />
        </svg>
      </button>
    </div>
  );
};

export default WindowTitleBar;

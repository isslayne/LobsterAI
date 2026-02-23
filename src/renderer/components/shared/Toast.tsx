import React, { useState, useEffect, useCallback } from 'react';

export interface ToastProps {
  message: string;
  type?: 'info' | 'success' | 'error' | 'warning';
  onClose?: () => void;
}

const Toast: React.FC<ToastProps> = ({ message, type = 'info', onClose }) => {
  const [isExiting, setIsExiting] = useState(false);

  const handleClose = useCallback(() => {
    setIsExiting(true);
  }, []);

  const handleAnimationEnd = useCallback(() => {
    if (isExiting) onClose?.();
  }, [isExiting, onClose]);

  // Reset exit state when a new message arrives
  useEffect(() => {
    setIsExiting(false);
  }, [message]);

  // Listen for timer-triggered close event
  useEffect(() => {
    const handler = () => setIsExiting(true);
    window.addEventListener('toast:requestClose', handler);
    return () => window.removeEventListener('toast:requestClose', handler);
  }, []);

  const iconColor = {
    info: 'text-accent',
    success: 'text-success',
    error: 'text-danger',
    warning: 'text-warning',
  }[type];

  return (
    <div
      className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 ${isExiting ? 'animate-toast-out' : 'animate-toast-in'}`}
      onAnimationEnd={handleAnimationEnd}
    >
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-surface border border-border text-content text-sm shadow-elevated min-w-[200px] max-w-md">
        <span className={`shrink-0 ${iconColor}`}>
          {type === 'success' && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
          )}
          {type === 'error' && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
          )}
          {type === 'warning' && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
          )}
          {type === 'info' && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
          )}
        </span>
        <span className="flex-1">{message}</span>
        {onClose && (
          <button type="button" onClick={handleClose} className="shrink-0 text-content-tertiary hover:text-content-secondary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default Toast;

import { useState, useCallback, useEffect, useRef } from 'react';

const TOAST_DURATION_MS = 2200;

export interface ToastState {
  toastMessage: string | null;
  showToast: (message: string) => void;
  clearToast: () => void;
}

export function useToast(): ToastState {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('toast:requestClose'));
      timerRef.current = null;
    }, TOAST_DURATION_MS);
  }, []);

  // Listen for toast events from child components
  useEffect(() => {
    const handler = (e: Event) => {
      const message = (e as CustomEvent<string>).detail;
      if (message) showToast(message);
    };
    window.addEventListener('app:showToast', handler);
    return () => window.removeEventListener('app:showToast', handler);
  }, [showToast]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { toastMessage, showToast, clearToast };
}

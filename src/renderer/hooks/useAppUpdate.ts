import { useState, useCallback, useEffect } from 'react';
import { checkForAppUpdate, type AppUpdateInfo, UPDATE_POLL_INTERVAL_MS } from '../services/appUpdate';
import { i18nService } from '../services/i18n';

export interface AppUpdateState {
  updateInfo: AppUpdateInfo | null;
  showUpdateModal: boolean;
  setShowUpdateModal: (show: boolean) => void;
  handleOpenUpdateModal: () => void;
  handleConfirmUpdate: () => Promise<void>;
}

export function useAppUpdate(isInitialized: boolean, showToast: (msg: string) => void): AppUpdateState {
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  const runUpdateCheck = useCallback(async () => {
    try {
      const currentVersion = await window.electron.appInfo.getVersion();
      const nextUpdate = await checkForAppUpdate(currentVersion);
      setUpdateInfo(nextUpdate);
      if (!nextUpdate) {
        setShowUpdateModal(false);
      }
    } catch (error) {
      console.error('Failed to check app update:', error);
      setUpdateInfo(null);
      setShowUpdateModal(false);
    }
  }, []);

  const handleOpenUpdateModal = useCallback(() => {
    if (!updateInfo) return;
    setShowUpdateModal(true);
  }, [updateInfo]);

  const handleConfirmUpdate = useCallback(async () => {
    if (!updateInfo) return;
    setShowUpdateModal(false);
    try {
      const result = await window.electron.shell.openExternal(updateInfo.url);
      if (!result.success) {
        showToast(i18nService.t('updateOpenFailed'));
      }
    } catch (error) {
      console.error('Failed to open update url:', error);
      showToast(i18nService.t('updateOpenFailed'));
    }
  }, [updateInfo, showToast]);

  useEffect(() => {
    if (!isInitialized) return;

    let cancelled = false;

    const checkUpdate = async () => {
      if (cancelled) return;
      await runUpdateCheck();
    };

    void checkUpdate();
    const timer = window.setInterval(() => {
      void checkUpdate();
    }, UPDATE_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isInitialized, runUpdateCheck]);

  return {
    updateInfo,
    showUpdateModal,
    setShowUpdateModal,
    handleOpenUpdateModal,
    handleConfirmUpdate,
  };
}

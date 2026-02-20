import React from 'react';
import { i18nService } from '../../services/i18n';

export interface ErrorScreenProps {
  error: string;
  onShowSettings: () => void;
}

const ErrorScreen: React.FC<ErrorScreenProps> = ({ error, onShowSettings }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-base">
      <div className="flex flex-col items-center space-y-6 max-w-md px-6">
        <div className="w-16 h-16 rounded-full bg-danger flex items-center justify-center shadow-elevated">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </div>
        <div className="text-content text-xl font-medium text-center">{error}</div>
        <button
          onClick={onShowSettings}
          className="px-6 py-2.5 bg-accent hover:bg-accent-hover text-white rounded-xl shadow-card text-sm font-medium"
        >
          {i18nService.t('openSettings')}
        </button>
      </div>
    </div>
  );
};

export default ErrorScreen;

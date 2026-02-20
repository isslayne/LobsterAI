import React from 'react';
import { i18nService } from '../../services/i18n';

const LoadingScreen: React.FC = () => {
  return (
    <div className="flex-1 flex items-center justify-center bg-base">
      <div className="flex flex-col items-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-accent flex items-center justify-center animate-pulse">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </div>
        <div className="w-24 h-1 rounded-full bg-accent/20 overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-accent animate-shimmer" />
        </div>
        <div className="text-content text-xl font-medium">{i18nService.t('loading')}</div>
      </div>
    </div>
  );
};

export default LoadingScreen;

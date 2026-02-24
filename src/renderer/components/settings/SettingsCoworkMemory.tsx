import React, { useState, useEffect, useCallback } from 'react';
import { coworkService } from '../../services/cowork';
import { i18nService } from '../../services/i18n';
import type { CoworkUserMemoryEntry, CoworkMemoryStats } from '../../types/cowork';

export interface SettingsCoworkMemoryProps {
  memoryEnabled: boolean;
  onMemoryEnabledChange: (enabled: boolean) => void;
  memoryLlmJudgeEnabled: boolean;
  onMemoryLlmJudgeEnabledChange: (enabled: boolean) => void;
}

const formatUpdatedAt = (timestamp: number): string => {
  try { return new Date(timestamp).toLocaleString(); } catch { return String(timestamp); }
};

const SettingsCoworkMemory: React.FC<SettingsCoworkMemoryProps> = ({
  memoryEnabled, onMemoryEnabledChange, memoryLlmJudgeEnabled, onMemoryLlmJudgeEnabledChange,
}) => {
  const [entries, setEntries] = useState<CoworkUserMemoryEntry[]>([]);
  const [stats, setStats] = useState<CoworkMemoryStats | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');

  const loadEntries = useCallback(async () => {
    setListLoading(true);
    try {
      const result = await coworkService.listMemoryEntries({ query: query || undefined, limit: 200 });
      if (result) setEntries(result);
    } catch (err) {
      console.error('Failed to load memory entries:', err);
    } finally {
      setListLoading(false);
    }
  }, [query]);

  const loadStats = useCallback(async () => {
    try {
      const result = await coworkService.getMemoryStats();
      if (result) setStats(result);
    } catch (err) {
      console.error('Failed to load memory stats:', err);
    }
  }, []);

  useEffect(() => { loadEntries(); loadStats(); }, [loadEntries, loadStats]);

  const handleOpenAddModal = () => {
    setEditingId(null);
    setDraftText('');
    setShowModal(true);
  };

  const handleEditEntry = (entry: CoworkUserMemoryEntry) => {
    setEditingId(entry.id);
    setDraftText(entry.text);
    setShowModal(true);
  };

  const handleDeleteEntry = async (entry: CoworkUserMemoryEntry) => {
    setListLoading(true);
    try {
      await coworkService.deleteMemoryEntry({ id: entry.id });
      await loadEntries();
      await loadStats();
    } catch (err) {
      console.error('Failed to delete memory entry:', err);
    } finally {
      setListLoading(false);
    }
  };

  const handleSaveEntry = async () => {
    const text = draftText.trim();
    if (!text) return;
    setListLoading(true);
    try {
      if (editingId) {
        await coworkService.updateMemoryEntry({ id: editingId, text });
      } else {
        await coworkService.createMemoryEntry({ text });
      }
      setShowModal(false);
      await loadEntries();
      await loadStats();
    } catch (err) {
      console.error('Failed to save memory entry:', err);
    } finally {
      setListLoading(false);
    }
  };

  const getStatusLabel = (status: string) => {
    if (status === 'created') return i18nService.t('coworkMemoryStatusActive') || 'Active';
    if (status === 'stale') return i18nService.t('coworkMemoryStatusInactive') || 'Inactive';
    return status;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h2 className="text-[14px] font-semibold text-[#EAEAF0] tracking-[0.5px] mb-1">
          {i18nService.t('coworkMemoryTitle') || '记忆'}
        </h2>
        <p className="text-xs text-content-secondary">
          {i18nService.t('coworkMemoryDesc') || '管理 AI 记忆功能，让助手记住重要信息'}
        </p>
      </div>
      {/* Toggles section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="block text-sm font-medium text-content">
              {i18nService.t('coworkMemoryEnabled') || 'Enable Memory'}
            </span>
            <span className="block text-xs text-content-secondary mt-0.5">
              {i18nService.t('coworkMemoryEnabledHint') || 'Automatically extract and remember information from conversations'}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={memoryEnabled}
            onClick={() => onMemoryEnabledChange(!memoryEnabled)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              memoryEnabled ? 'bg-accent' : 'bg-border'
            }`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full transition-transform ${memoryEnabled ? 'bg-white translate-x-6' : 'bg-content-secondary translate-x-1'}`} />
          </button>
        </div>
        <div className={`flex items-center justify-between ${memoryEnabled ? '' : 'opacity-60'}`}>
          <div>
            <span className="block text-sm font-medium text-content">
              {i18nService.t('coworkMemoryLlmJudgeEnabled') || 'LLM Judge'}
            </span>
            <span className="block text-xs text-content-secondary mt-0.5">
              {i18nService.t('coworkMemoryLlmJudgeEnabledHint') || 'Use LLM to validate memory candidates for higher accuracy'}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={memoryLlmJudgeEnabled}
            onClick={() => { if (memoryEnabled) onMemoryLlmJudgeEnabledChange(!memoryLlmJudgeEnabled); }}
            disabled={!memoryEnabled}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              memoryLlmJudgeEnabled && memoryEnabled ? 'bg-accent' : 'bg-border'
            } ${!memoryEnabled ? 'cursor-not-allowed' : ''}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full transition-transform ${memoryLlmJudgeEnabled && memoryEnabled ? 'bg-white translate-x-6' : 'bg-content-secondary translate-x-1'}`} />
          </button>
        </div>
        <div className="border-t border-border" />
      </div>

      {/* Memory entries section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-sm font-medium text-content">
              {i18nService.t('coworkMemoryCrudTitle') || 'Memory Entries'}
            </div>
            <div className="text-xs text-content-secondary">
              {i18nService.t('coworkMemoryManageHint') || 'Manage stored memory entries'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium transition-colors active:scale-[0.98]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-1.5"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></svg>
            {i18nService.t('coworkMemoryCrudCreate') || 'Add'}
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="text-xs text-content-secondary flex items-center gap-3">
            <span>共 {stats.created + stats.stale} 条</span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] shrink-0" />
              {i18nService.t('coworkMemoryActiveLabel') || '生效'} {stats.created}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-content-tertiary shrink-0" />
              {i18nService.t('coworkMemoryInactiveLabel') || '未激活'} {stats.stale}
            </span>
          </div>
        )}

        {/* Search */}
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={i18nService.t('coworkMemorySearchPlaceholder') || 'Search memory...'}
          className="w-full rounded-lg border border-border bg-surface-inset px-3 py-2 text-sm text-content focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
        />

        {/* Entry list */}
        <div className="max-h-[500px] overflow-auto rounded-lg border border-border">
          {listLoading ? (
            <div className="px-3 py-3 text-xs text-content-secondary">
              {i18nService.t('loading') || 'Loading...'}
            </div>
          ) : entries.length === 0 ? (
            <div className="px-3 py-3 text-xs text-content-secondary">
              {i18nService.t('coworkMemoryEmpty') || 'No entries'}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {entries.map((entry) => (
                <div key={entry.id} className="group px-3 py-3 text-xs hover:bg-surface-hover transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-1 min-w-0">
                      <div className="text-xs text-content break-words">{entry.text}</div>
                      <div className="text-[10px] text-content-tertiary">
                        {formatUpdatedAt(entry.updatedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        entry.status === 'created'
                          ? 'bg-[rgba(34,197,94,0.15)] text-[#22c55e]'
                          : 'bg-surface border border-border text-content-secondary'
                      }`}>
                        {getStatusLabel(entry.status)}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => handleEditEntry(entry)}
                          className="p-1 rounded text-content-secondary hover:text-content hover:bg-surface-hover transition-colors"
                          title={i18nService.t('edit') || 'Edit'}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry)}
                          className="p-1 rounded text-content-secondary hover:text-[#ef4444] hover:bg-danger-bg transition-colors disabled:opacity-60"
                          disabled={listLoading}
                          title={i18nService.t('delete') || 'Delete'}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 px-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-base border border-border rounded-2xl shadow-modal w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-5 pb-4 border-b border-border">
              <h3 className="text-sm font-semibold text-content">
                {editingId
                  ? (i18nService.t('coworkMemoryCrudUpdate') || 'Edit Memory')
                  : (i18nService.t('coworkMemoryCrudCreate') || 'Add Memory')}
              </h3>
            </div>
            <div className="px-5 py-4 space-y-3">
              {editingId && (
                <div className="rounded-lg border border-border px-2 py-1 text-xs text-content-secondary">
                  {i18nService.t('coworkMemoryEditingTag') || 'Editing existing entry'}
                </div>
              )}
              <textarea
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={i18nService.t('coworkMemoryCrudTextPlaceholder') || 'Enter memory content...'}
                autoFocus
                className="min-h-[200px] w-full rounded-lg border border-border bg-surface-inset px-3 py-2 text-sm text-content focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 px-5 pb-5">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-3 py-1.5 text-sm text-content font-medium rounded-lg border border-border hover:bg-surface-hover transition-colors"
              >
                {i18nService.t('cancel') || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveEntry}
                disabled={!draftText.trim() || listLoading}
                className="px-3 py-1.5 text-sm text-white font-medium bg-accent hover:bg-accent-hover rounded-lg disabled:opacity-60 transition-colors active:scale-[0.98]"
              >
                {editingId ? (i18nService.t('save') || 'Save') : (i18nService.t('coworkMemoryCrudCreate') || 'Add')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsCoworkMemory;

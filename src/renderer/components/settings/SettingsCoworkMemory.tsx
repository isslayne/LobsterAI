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
      {/* Toggles section */}
      <div className="space-y-3 rounded-xl border border-border px-4 py-4">
        <div className="text-sm font-medium text-content">
          {i18nService.t('coworkMemoryTitle') || 'Memory'}
        </div>
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={memoryEnabled}
            onChange={(e) => onMemoryEnabledChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--t-accent)] rounded"
          />
          <span>
            <span className="block text-sm text-content">
              {i18nService.t('coworkMemoryEnabled') || 'Enable Memory'}
            </span>
            <span className="block text-xs text-content-secondary mt-0.5">
              {i18nService.t('coworkMemoryEnabledHint') || 'Automatically extract and remember information from conversations'}
            </span>
            <span className="block text-xs text-content-tertiary mt-0.5">
              {i18nService.t('coworkMemorySimpleHint') || ''}
            </span>
          </span>
        </label>
        <label className={`flex items-start gap-3 ${memoryEnabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
          <input
            type="checkbox"
            checked={memoryLlmJudgeEnabled}
            onChange={(e) => onMemoryLlmJudgeEnabledChange(e.target.checked)}
            disabled={!memoryEnabled}
            className="mt-0.5 h-4 w-4 accent-[var(--t-accent)] rounded"
          />
          <span>
            <span className="block text-sm text-content">
              {i18nService.t('coworkMemoryLlmJudgeEnabled') || 'LLM Judge'}
            </span>
            <span className="block text-xs text-content-secondary mt-0.5">
              {i18nService.t('coworkMemoryLlmJudgeEnabledHint') || 'Use LLM to validate memory candidates for higher accuracy'}
            </span>
          </span>
        </label>
      </div>

      {/* Memory entries section */}
      <div className="space-y-4 rounded-xl border border-border px-4 py-4">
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
          <div className="text-xs text-content-secondary">
            {`${i18nService.t('coworkMemoryTotalLabel') || 'Total'}: ${stats.created + stats.stale} · ${i18nService.t('coworkMemoryActiveLabel') || 'Active'}: ${stats.created} · ${i18nService.t('coworkMemoryInactiveLabel') || 'Inactive'}: ${stats.stale}`}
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
                <div key={entry.id} className="px-3 py-3 text-xs hover:bg-surface-hover transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-1 min-w-0">
                      <div className="font-medium text-content break-words">{entry.text}</div>
                      <div className="flex flex-wrap items-center gap-2 text-content-tertiary">
                        <span className="rounded-full border border-border px-2 py-0.5">
                          {getStatusLabel(entry.status)}
                        </span>
                        <span>
                          {`${i18nService.t('coworkMemoryUpdatedAt') || 'Updated'}: ${formatUpdatedAt(entry.updatedAt)}`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditEntry(entry)}
                        className="px-2 py-1 rounded border border-border text-content hover:bg-surface-hover transition-colors"
                      >
                        {i18nService.t('edit') || 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry)}
                        className="px-2 py-1 rounded border border-border text-[#ef4444] hover:bg-danger-bg transition-colors disabled:opacity-60"
                        disabled={listLoading}
                      >
                        {i18nService.t('delete') || 'Delete'}
                      </button>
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

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { setViewMode } from '../../store/slices/scheduledTaskSlice';
import { scheduledTaskService } from '../../services/scheduledTask';
import { i18nService } from '../../services/i18n';
import type { ScheduledTaskRun } from '../../types/scheduledTask';

function formatDuration(ms: number | null): string {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms / 60000)}m`;
}

type RunFilter = 'all' | 'success' | 'error';
const PAGE_SIZE = 20;

const statusBadge: Record<string, { bg: string; text: string; label: string }> = {
  running: { bg: 'bg-accent/10', text: 'text-accent', label: 'scheduledTasksStatusRunning' },
  success: { bg: 'bg-success/10', text: 'text-success', label: 'scheduledTasksStatusSuccess' },
  error: { bg: 'bg-danger-bg', text: 'text-danger', label: 'scheduledTasksStatusError' },
};

interface TaskRunHistoryProps {
  taskId: string;
}

const TaskRunHistory: React.FC<TaskRunHistoryProps> = ({ taskId }) => {
  const dispatch = useDispatch();
  const runs = useSelector((state: RootState) => state.scheduledTask.runs[taskId] ?? []);
  const [filter, setFilter] = useState<RunFilter>('all');
  const [page, setPage] = useState(0);
  const [expandedRuns, setExpandedRuns] = useState<Set<string>>(new Set());

  useEffect(() => {
    scheduledTaskService.loadRuns(taskId, 200);
  }, [taskId]);

  const handleBack = useCallback(() => {
    dispatch(setViewMode('detail'));
  }, [dispatch]);

  const toggleRunExpanded = useCallback((runId: string) => {
    setExpandedRuns((prev) => {
      const next = new Set(prev);
      if (next.has(runId)) next.delete(runId);
      else next.add(runId);
      return next;
    });
  }, []);

  const filteredRuns = useMemo(() => {
    if (filter === 'all') return runs;
    return runs.filter((r) => r.status === filter);
  }, [runs, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredRuns.length / PAGE_SIZE));
  const pagedRuns = filteredRuns.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const filterTabs: Array<{ key: RunFilter; label: string }> = [
    { key: 'all', label: i18nService.t('scheduledTasksFilterAll') },
    { key: 'success', label: i18nService.t('scheduledTasksFilterSuccess') },
    { key: 'error', label: i18nService.t('scheduledTasksFilterError') },
  ];

  return (
    <div className="flex-1 overflow-y-auto min-h-0">
      <div className="max-w-2xl mx-auto px-6 py-6 space-y-4">
        {/* Breadcrumb */}
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1.5 text-sm text-content-secondary hover:text-content transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" /><path d="M12 19l-7-7 7-7" />
          </svg>
          {i18nService.t('scheduledTasksBackToDetail')}
        </button>

        {/* Filter tabs */}
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5 w-fit">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => { setFilter(tab.key); setPage(0); }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                filter === tab.key
                  ? 'bg-accent text-white'
                  : 'text-content-secondary hover:bg-surface-hover'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Run list */}
        {pagedRuns.length === 0 ? (
          <div className="text-center py-12 text-sm text-content-secondary">
            {i18nService.t('scheduledTasksNoRuns')}
          </div>
        ) : (
          <div className="space-y-1">
            {pagedRuns.map((run: ScheduledTaskRun, idx: number) => {
              const badge = statusBadge[run.status];
              const isExpanded = expandedRuns.has(run.id);
              const seqNum = page * PAGE_SIZE + idx + 1;
              return (
                <div key={run.id} className="rounded-lg border border-border/50">
                  <button
                    type="button"
                    onClick={() => toggleRunExpanded(run.id)}
                    className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-surface-hover/50 transition-colors rounded-lg"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs text-content-tertiary w-6 text-right shrink-0">#{seqNum}</span>
                      {badge && (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${badge.bg} ${badge.text}`}>
                          {i18nService.t(badge.label)}
                        </span>
                      )}
                      <span className="text-sm text-content">
                        {new Date(run.startedAt).toLocaleString()}
                      </span>
                      <span className="text-xs text-content-tertiary">
                        {formatDuration(run.durationMs)}
                      </span>
                    </div>
                    <svg
                      width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                      className={`text-content-tertiary shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                  {isExpanded && (
                    <div className="px-3 pb-3 space-y-2">
                      {run.error && (
                        <pre className="text-xs text-danger bg-surface-inset rounded-lg p-3 whitespace-pre-wrap overflow-auto max-h-60">
                          {run.error}
                        </pre>
                      )}
                      {run.sessionId && (
                        <button
                          type="button"
                          onClick={() => {
                            window.dispatchEvent(new CustomEvent('scheduledTask:viewSession', {
                              detail: { sessionId: run.sessionId },
                            }));
                          }}
                          className="text-xs text-accent hover:text-accent-hover transition-colors"
                        >
                          {i18nService.t('scheduledTasksViewSession')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-3 py-1.5 text-xs rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {i18nService.t('scheduledTasksPrevPage')}
            </button>
            <span className="text-xs text-content-secondary">
              {page + 1} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="px-3 py-1.5 text-xs rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {i18nService.t('scheduledTasksNextPage')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskRunHistory;

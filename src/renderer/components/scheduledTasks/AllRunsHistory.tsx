import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { selectTask, setViewMode } from '../../store/slices/scheduledTaskSlice';
import { scheduledTaskService } from '../../services/scheduledTask';
import { i18nService } from '../../services/i18n';
import type { ScheduledTaskRunWithName } from '../../types/scheduledTask';

function formatDuration(ms: number | null): string {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms / 60000)}m`;
}

type TimeRange = 'today' | 'week' | 'month' | 'all';
type StatusFilter = 'all' | 'success' | 'error';
const PAGE_SIZE = 20;

const statusBadge: Record<string, { bg: string; text: string; label: string }> = {
  running: { bg: 'bg-accent/10', text: 'text-accent', label: 'scheduledTasksStatusRunning' },
  success: { bg: 'bg-success/10', text: 'text-success', label: 'scheduledTasksStatusSuccess' },
  error: { bg: 'bg-danger-bg', text: 'text-danger', label: 'scheduledTasksStatusError' },
};

function getStartOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getTimeRangeStart(range: TimeRange): number | null {
  const now = new Date();
  switch (range) {
    case 'today':
      return getStartOfDay(now).getTime();
    case 'week': {
      const d = getStartOfDay(now);
      d.setDate(d.getDate() - d.getDay());
      return d.getTime();
    }
    case 'month': {
      const d = getStartOfDay(now);
      d.setDate(1);
      return d.getTime();
    }
    case 'all':
      return null;
  }
}

const AllRunsHistory: React.FC = () => {
  const dispatch = useDispatch();
  const allRuns = useSelector((state: RootState) => state.scheduledTask.allRuns);
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(0);

  useEffect(() => {
    scheduledTaskService.loadAllRuns(500);
  }, []);

  const filteredRuns = useMemo(() => {
    let result: ScheduledTaskRunWithName[] = allRuns;

    const rangeStart = getTimeRangeStart(timeRange);
    if (rangeStart !== null) {
      result = result.filter((r) => new Date(r.startedAt).getTime() >= rangeStart);
    }

    if (statusFilter !== 'all') {
      result = result.filter((r) => r.status === statusFilter);
    }

    return result;
  }, [allRuns, timeRange, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRuns.length / PAGE_SIZE));
  const pagedRuns = filteredRuns.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleViewTask = useCallback((taskId: string) => {
    dispatch(selectTask(taskId));
    dispatch(setViewMode('detail'));
  }, [dispatch]);

  const timeRangeOptions: Array<{ key: TimeRange; label: string }> = [
    { key: 'today', label: i18nService.t('scheduledTasksTimeRangeToday') },
    { key: 'week', label: i18nService.t('scheduledTasksTimeRangeWeek') },
    { key: 'month', label: i18nService.t('scheduledTasksTimeRangeMonth') },
    { key: 'all', label: i18nService.t('scheduledTasksTimeRangeAll') },
  ];

  const statusOptions: Array<{ key: StatusFilter; label: string }> = [
    { key: 'all', label: i18nService.t('scheduledTasksFilterAll') },
    { key: 'success', label: i18nService.t('scheduledTasksFilterSuccess') },
    { key: 'error', label: i18nService.t('scheduledTasksFilterError') },
  ];

  const inputClass = 'rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-content focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent transition-colors';

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex items-center gap-3">
        <select
          value={timeRange}
          onChange={(e) => { setTimeRange(e.target.value as TimeRange); setPage(0); }}
          className={inputClass}
        >
          {timeRangeOptions.map((opt) => (
            <option key={opt.key} value={opt.key}>{opt.label}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value as StatusFilter); setPage(0); }}
          className={inputClass}
        >
          {statusOptions.map((opt) => (
            <option key={opt.key} value={opt.key}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {pagedRuns.length === 0 ? (
        <div className="text-center py-12 text-sm text-content-secondary">
          {i18nService.t('scheduledTasksHistoryEmpty')}
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-content-tertiary text-left">
              <th className="pb-2 font-medium text-xs">{i18nService.t('scheduledTasksHistoryColTitle')}</th>
              <th className="pb-2 font-medium text-xs">{i18nService.t('scheduledTasksHistoryColTime')}</th>
              <th className="pb-2 font-medium text-xs w-20">{i18nService.t('scheduledTasksHistoryColStatus')}</th>
            </tr>
          </thead>
          <tbody>
            {pagedRuns.map((run) => {
              const badge = statusBadge[run.status];
              return (
                <tr
                  key={run.id}
                  className="border-b border-border/50 hover:bg-surface-hover/50 cursor-pointer transition-colors"
                  onClick={() => handleViewTask(run.taskId)}
                >
                  <td className="py-3 text-content">
                    {run.taskName}
                    {run.status === 'running' && (
                      <svg className="inline-block w-3 h-3 ml-1.5 animate-spin text-accent" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                        <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" className="opacity-75" />
                      </svg>
                    )}
                  </td>
                  <td className="py-3 text-content-secondary text-xs">
                    {new Date(run.startedAt).toLocaleString()}
                    {run.durationMs !== null && (
                      <span className="ml-1.5 text-content-tertiary">({formatDuration(run.durationMs)})</span>
                    )}
                  </td>
                  <td className="py-3">
                    {badge && (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${badge.bg} ${badge.text}`}>
                        {i18nService.t(badge.label)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
  );
};

export default AllRunsHistory;

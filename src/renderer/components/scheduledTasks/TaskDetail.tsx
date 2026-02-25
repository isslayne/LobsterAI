import React, { useEffect, useState, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { setViewMode, selectTask } from '../../store/slices/scheduledTaskSlice';
import { scheduledTaskService } from '../../services/scheduledTask';
import { i18nService } from '../../services/i18n';
import type { ScheduledTask, Schedule, ScheduledTaskRun } from '../../types/scheduledTask';

function formatScheduleLabel(schedule: Schedule): string {
  switch (schedule.type) {
    case 'at':
      return schedule.datetime ? new Date(schedule.datetime).toLocaleString() : '-';
    case 'interval': {
      const unitKey = schedule.unit === 'minutes' ? 'scheduledTasksFormIntervalMinutes' :
        schedule.unit === 'hours' ? 'scheduledTasksFormIntervalHours' : 'scheduledTasksFormIntervalDays';
      return `${i18nService.t('scheduledTasksScheduleEvery')} ${schedule.value ?? 0} ${i18nService.t(unitKey)}`;
    }
    case 'cron':
      return schedule.expression ?? '';
    default:
      return '-';
  }
}

function formatDuration(ms: number | null): string {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms / 60000)}m`;
}

const statusBadge: Record<string, { bg: string; text: string; label: string }> = {
  running: { bg: 'bg-accent/10', text: 'text-accent', label: 'scheduledTasksStatusRunning' },
  success: { bg: 'bg-success/10', text: 'text-success', label: 'scheduledTasksStatusSuccess' },
  error: { bg: 'bg-danger-bg', text: 'text-danger', label: 'scheduledTasksStatusError' },
};

interface TaskDetailProps {
  task: ScheduledTask;
}

const TaskDetail: React.FC<TaskDetailProps> = ({ task }) => {
  const dispatch = useDispatch();
  const runs = useSelector((state: RootState) => state.scheduledTask.runs[task.id] ?? []);
  const [expandedRuns, setExpandedRuns] = useState<Set<string>>(new Set());
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  useEffect(() => {
    scheduledTaskService.loadRuns(task.id);
  }, [task.id]);

  const handleBack = useCallback(() => {
    dispatch(selectTask(null));
    dispatch(setViewMode('list'));
  }, [dispatch]);

  const handleEdit = useCallback(() => {
    dispatch(setViewMode('edit'));
  }, [dispatch]);

  const handleRunNow = useCallback(async () => {
    await scheduledTaskService.runManually(task.id);
  }, [task.id]);

  const handleToggle = useCallback(async () => {
    await scheduledTaskService.toggleTask(task.id, !task.enabled);
  }, [task.id, task.enabled]);

  const handleDelete = useCallback(async () => {
    await scheduledTaskService.deleteTask(task.id);
    setDeleteModalOpen(false);
    dispatch(selectTask(null));
    dispatch(setViewMode('list'));
  }, [task.id, dispatch]);

  const toggleRunExpanded = useCallback((runId: string) => {
    setExpandedRuns((prev) => {
      const next = new Set(prev);
      if (next.has(runId)) next.delete(runId);
      else next.add(runId);
      return next;
    });
  }, []);

  const badge = task.state.lastStatus ? statusBadge[task.state.lastStatus] : null;
  const recentRuns = runs.slice(0, 10);

  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Topbar */}
      <div className="draggable relative flex h-12 items-center px-4 border-b border-border shrink-0 gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="non-draggable h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover transition-colors shrink-0"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5" /><path d="M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-sm font-medium text-content">{task.name}</h1>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
      <div className="max-w-2xl mx-auto px-6 py-6 space-y-5">

        {/* Task info card */}
        <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
          <div className="flex items-start justify-between">
            <div className="space-y-1.5">
              <p className="text-sm text-content-secondary font-mono">{formatScheduleLabel(task.schedule)}</p>
            </div>
            {badge && (
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${badge.bg} ${badge.text}`}>
                {i18nService.t(badge.label)}
              </span>
            )}
            {!task.state.lastStatus && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-surface-hover text-content-tertiary">
                {i18nService.t('scheduledTasksStatusIdle')}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/50">
            <div>
              <div className="text-xs text-content-tertiary mb-0.5">{i18nService.t('scheduledTasksLastRun')}</div>
              <div className="text-sm text-content">
                {task.state.lastRunAtMs ? new Date(task.state.lastRunAtMs).toLocaleString() : '-'}
              </div>
            </div>
            <div>
              <div className="text-xs text-content-tertiary mb-0.5">{i18nService.t('scheduledTasksNextRun')}</div>
              <div className="text-sm text-content">
                {task.state.nextRunAtMs ? new Date(task.state.nextRunAtMs).toLocaleString() : '-'}
              </div>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRunNow}
            disabled={!!task.state.runningAtMs}
            className="px-3 py-1.5 text-sm rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5,3 19,12 5,21" />
            </svg>
            {i18nService.t('scheduledTasksRun')}
          </button>
          <button
            type="button"
            onClick={handleToggle}
            className="px-3 py-1.5 text-sm rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors"
          >
            {task.enabled ? i18nService.t('scheduledTasksPause') : i18nService.t('scheduledTasksResume')}
          </button>
          <button
            type="button"
            onClick={handleEdit}
            className="px-3 py-1.5 text-sm rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            {i18nService.t('scheduledTasksEdit')}
          </button>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="px-3 py-1.5 text-sm rounded-lg border border-border text-danger hover:bg-danger-bg transition-colors flex items-center gap-1.5"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
            {i18nService.t('scheduledTasksDelete')}
          </button>
        </div>

        {/* Prompt section */}
        <div className="rounded-xl border border-border bg-surface p-4">
          <h3 className="text-sm font-semibold text-content mb-2">{i18nService.t('scheduledTasksPrompt')}</h3>
          <div className="text-sm text-content whitespace-pre-wrap bg-surface-inset rounded-lg p-3">
            {task.prompt}
          </div>
        </div>

        {/* Run history */}
        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-content">{i18nService.t('scheduledTasksRunHistory')}</h3>
          </div>

          {recentRuns.length === 0 ? (
            <div className="text-center py-6 text-sm text-content-secondary">
              {i18nService.t('scheduledTasksNoRuns')}
            </div>
          ) : (
            <div className="space-y-1">
              {recentRuns.map((run: ScheduledTaskRun) => {
                const runBadge = statusBadge[run.status];
                const isExpanded = expandedRuns.has(run.id);
                return (
                  <div key={run.id} className="rounded-lg border border-border/50">
                    <button
                      type="button"
                      onClick={() => toggleRunExpanded(run.id)}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-surface-hover/50 transition-colors rounded-lg"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {runBadge && (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${runBadge.bg} ${runBadge.text}`}>
                            {i18nService.t(runBadge.label)}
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
                      <div className="px-3 pb-3">
                        {run.error && (
                          <div className="text-xs text-danger bg-danger-bg rounded-lg p-2 mb-2">
                            {run.error}
                          </div>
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

          {runs.length > 10 && (
            <button
              type="button"
              onClick={() => dispatch(setViewMode('allRuns'))}
              className="w-full py-2.5 mt-3 text-sm text-accent hover:text-accent-hover transition-colors"
            >
              {i18nService.t('scheduledTasksViewAllRuns')}
            </button>
          )}
        </div>
      </div>
      </div>

      {/* Delete confirmation modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center">
          <div className="bg-surface-elevated rounded-xl border border-border p-6 max-w-sm w-full mx-4 shadow-modal animate-modal-in">
            <h3 className="text-base font-semibold text-content mb-2">
              {i18nService.t('scheduledTasksDeleteConfirmTitle')}
            </h3>
            <p className="text-sm text-content-secondary mb-5">
              {i18nService.t('scheduledTasksDeleteConfirm').replace('{name}', task.name)}
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 text-sm rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors"
              >
                {i18nService.t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-danger text-white hover:opacity-80 transition-opacity"
              >
                {i18nService.t('scheduledTasksDelete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskDetail;

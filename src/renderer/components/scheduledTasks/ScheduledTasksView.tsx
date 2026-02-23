import React, { useCallback, useState, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { selectTask, setViewMode } from '../../store/slices/scheduledTaskSlice';
import { scheduledTaskService } from '../../services/scheduledTask';
import { i18nService } from '../../services/i18n';
import type { ScheduledTask, Schedule } from '../../types/scheduledTask';
import TaskForm from './TaskForm';
import TaskDetail from './TaskDetail';
import TaskRunHistory from './TaskRunHistory';
import AllRunsHistory from './AllRunsHistory';

export interface ScheduledTasksViewProps {
  isSidebarCollapsed?: boolean;
  isCollapsing?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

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
      return `${schedule.expression ?? ''}`;
    default:
      return '-';
  }
}

const statusBadge: Record<string, { bg: string; text: string; label: string }> = {
  running: { bg: 'bg-accent/10', text: 'text-accent', label: 'scheduledTasksStatusRunning' },
  success: { bg: 'bg-success/10', text: 'text-success', label: 'scheduledTasksStatusSuccess' },
  error: { bg: 'bg-danger-bg', text: 'text-danger', label: 'scheduledTasksStatusError' },
};

const ScheduledTasksView: React.FC<ScheduledTasksViewProps> = ({
  isSidebarCollapsed, isCollapsing, onToggleSidebar, onNewChat, updateBadge,
}) => {
  const dispatch = useDispatch();
  const isMac = window.electron.platform === 'darwin';
  const tasks = useSelector((state: RootState) => state.scheduledTask.tasks);
  const viewMode = useSelector((state: RootState) => state.scheduledTask.viewMode);
  const selectedTaskId = useSelector((state: RootState) => state.scheduledTask.selectedTaskId);
  const [activeTab, setActiveTab] = useState<'tasks' | 'history'>('tasks');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleteTargetName, setDeleteTargetName] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const selectedTask = useMemo(() => {
    if (!selectedTaskId) return null;
    return tasks.find((t) => t.id === selectedTaskId) ?? null;
  }, [tasks, selectedTaskId]);

  const handleCreateTask = useCallback(() => {
    dispatch(selectTask(null));
    dispatch(setViewMode('create'));
  }, [dispatch]);

  const handleToggleTask = useCallback(async (task: ScheduledTask, e: React.MouseEvent) => {
    e.stopPropagation();
    await scheduledTaskService.toggleTask(task.id, !task.enabled);
  }, []);

  const handleRunNow = useCallback(async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await scheduledTaskService.runManually(taskId);
  }, []);

  const handleEditTask = useCallback((taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    dispatch(selectTask(taskId));
    dispatch(setViewMode('edit'));
  }, [dispatch]);

  const handleRequestDelete = useCallback((taskId: string, taskName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTargetId(taskId);
    setDeleteTargetName(taskName);
    setDeleteModalOpen(true);
    setMenuOpenId(null);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTargetId) return;
    await scheduledTaskService.deleteTask(deleteTargetId);
    setDeleteModalOpen(false);
    setDeleteTargetId(null);
  }, [deleteTargetId]);

  const handleViewTask = useCallback((taskId: string) => {
    dispatch(selectTask(taskId));
    dispatch(setViewMode('detail'));
  }, [dispatch]);

  const handleTabChange = useCallback((tab: 'tasks' | 'history') => {
    setActiveTab(tab);
    if (tab === 'history') {
      dispatch(setViewMode('allRuns'));
    } else {
      dispatch(setViewMode('list'));
    }
  }, [dispatch]);

  // Sub-views (form, detail, run history)
  if (viewMode === 'create') {
    return (
      <div className="flex-1 flex flex-col bg-base h-full">
        <TaskForm />
      </div>
    );
  }

  if (viewMode === 'edit' && selectedTask) {
    return (
      <div className="flex-1 flex flex-col bg-base h-full">
        <TaskForm task={selectedTask} />
      </div>
    );
  }

  if (viewMode === 'detail' && selectedTask) {
    return (
      <div className="flex-1 flex flex-col bg-base h-full">
        <TaskDetail task={selectedTask} />
      </div>
    );
  }

  // allRuns from detail view (with task context for breadcrumb)
  if (viewMode === 'allRuns' && selectedTaskId) {
    return (
      <div className="flex-1 flex flex-col bg-base h-full">
        <TaskRunHistory taskId={selectedTaskId} />
      </div>
    );
  }

  // Main list/history view
  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Header */}
      <div className="draggable relative flex h-12 items-center justify-between px-4 border-b border-border shrink-0">
        <div
          className="flex items-center gap-3 h-8"
          style={{
            paddingLeft: isMac ? (isCollapsing ? '128px' : '0px') : (isCollapsing ? '72px' : '0px'),
            transition: 'padding-left 300ms ease-in-out',
          }}
        >
          {isSidebarCollapsed && (
            <div className={`non-draggable absolute inset-y-0 flex items-center gap-1 ${isMac ? 'left-[68px]' : 'left-[16px]'}`}>
              <button type="button" onClick={onToggleSidebar} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>
              </button>
              <button type="button" onClick={onNewChat} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              </button>
              {updateBadge}
            </div>
          )}
          <h1 className="text-sm font-medium text-content">{i18nService.t('scheduledTasks')}</h1>
        </div>
        <div className="non-draggable flex items-center gap-2">
          <div className="flex rounded-lg border border-border overflow-hidden">
            <button
              type="button"
              onClick={() => handleTabChange('tasks')}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                activeTab === 'tasks' ? 'bg-accent text-white' : 'text-content-secondary hover:bg-surface-hover'
              }`}
            >
              {i18nService.t('scheduledTasksTabTasks')}
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('history')}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                activeTab === 'history' ? 'bg-accent text-white' : 'text-content-secondary hover:bg-surface-hover'
              }`}
            >
              {i18nService.t('scheduledTasksTabHistory')}
            </button>
          </div>
          {activeTab === 'tasks' && (
            <button
              type="button"
              onClick={handleCreateTask}
              className="px-3 py-1.5 rounded-lg text-xs text-white bg-accent hover:bg-accent-hover transition-colors"
            >
              + {i18nService.t('scheduledTasksNewTask')}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-4xl mx-auto px-4 py-6">
          {activeTab === 'tasks' ? (
            <div className="space-y-2">
              {tasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="text-content-tertiary/40 mb-4">
                    <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                  </svg>
                  <p className="text-sm text-content-secondary mb-1">{i18nService.t('scheduledTasksEmptyState')}</p>
                  <p className="text-xs text-content-tertiary">{i18nService.t('scheduledTasksEmptyHint')}</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-content-tertiary text-left">
                      <th className="pb-2 font-medium text-xs">{i18nService.t('scheduledTasksListColTitle')}</th>
                      <th className="pb-2 font-medium text-xs">{i18nService.t('scheduledTasksListColSchedule')}</th>
                      <th className="pb-2 font-medium text-xs">{i18nService.t('scheduledTasksListColStatus')}</th>
                      <th className="pb-2 font-medium text-xs w-28"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => {
                      const badge = task.state.lastStatus ? statusBadge[task.state.lastStatus] : null;
                      return (
                        <tr
                          key={task.id}
                          className="group border-b border-border/50 hover:bg-surface-hover/50 cursor-pointer transition-colors"
                          onClick={() => handleViewTask(task.id)}
                        >
                          <td className="py-3 text-content">
                            <span className="font-medium">{task.name}</span>
                            {!task.enabled && (
                              <span className="ml-2 text-[10px] text-content-tertiary bg-surface-hover px-1.5 py-0.5 rounded">
                                {i18nService.t('scheduledTasksDisabled')}
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-content-secondary text-xs font-mono">
                            {formatScheduleLabel(task.schedule)}
                          </td>
                          <td className="py-3">
                            {badge && (
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${badge.bg} ${badge.text}`}>
                                {i18nService.t(badge.label)}
                              </span>
                            )}
                            {!badge && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-hover text-content-tertiary">
                                {i18nService.t('scheduledTasksStatusIdle')}
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {/* Run now */}
                              <button
                                type="button"
                                onClick={(e) => handleRunNow(task.id, e)}
                                disabled={!!task.state.runningAtMs}
                                className="p-1.5 rounded-md text-content-secondary hover:bg-accent-bg hover:text-accent transition-colors disabled:opacity-30"
                                title={i18nService.t('scheduledTasksRun')}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                  <polygon points="5,3 19,12 5,21" />
                                </svg>
                              </button>
                              {/* Edit */}
                              <button
                                type="button"
                                onClick={(e) => handleEditTask(task.id, e)}
                                className="p-1.5 rounded-md text-content-secondary hover:bg-accent-bg hover:text-accent transition-colors"
                                title={i18nService.t('scheduledTasksEdit')}
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                                  <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                                </svg>
                              </button>
                              {/* More menu */}
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMenuOpenId(menuOpenId === task.id ? null : task.id);
                                  }}
                                  className="p-1.5 rounded-md text-content-secondary hover:bg-surface-hover transition-colors"
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                    <circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
                                  </svg>
                                </button>
                                {menuOpenId === task.id && (
                                  <>
                                    <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setMenuOpenId(null); }} />
                                    <div className="absolute right-0 top-full mt-1 z-50 w-36 rounded-lg border border-border bg-surface-elevated shadow-popover py-1 animate-popover-in">
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); handleToggleTask(task, e); setMenuOpenId(null); }}
                                        className="w-full text-left px-3 py-2 text-sm text-content hover:bg-surface-hover transition-colors"
                                      >
                                        {task.enabled ? i18nService.t('scheduledTasksPause') : i18nService.t('scheduledTasksResume')}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => handleRequestDelete(task.id, task.name, e)}
                                        className="w-full text-left px-3 py-2 text-sm text-danger hover:bg-danger-bg transition-colors"
                                      >
                                        {i18nService.t('scheduledTasksDelete')}
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <AllRunsHistory />
          )}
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
              {i18nService.t('scheduledTasksDeleteConfirm').replace('{name}', deleteTargetName)}
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => { setDeleteModalOpen(false); setDeleteTargetId(null); }}
                className="px-4 py-2 text-sm rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors"
              >
                {i18nService.t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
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

export default ScheduledTasksView;

import React, { useCallback, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { selectTask, setViewMode } from '../../store/slices/scheduledTaskSlice';
import { scheduledTaskService } from '../../services/scheduledTask';
import { i18nService } from '../../services/i18n';
import type { ScheduledTask } from '../../types/scheduledTask';

export interface ScheduledTasksViewProps {
  isSidebarCollapsed?: boolean;
  isCollapsing?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

const ScheduledTasksView: React.FC<ScheduledTasksViewProps> = ({
  isSidebarCollapsed, isCollapsing, onToggleSidebar, onNewChat, updateBadge,
}) => {
  const dispatch = useDispatch();
  const isMac = window.electron.platform === 'darwin';
  const tasks = useSelector((state: RootState) => state.scheduledTask.tasks);
  const [activeTab, setActiveTab] = useState<'tasks' | 'history'>('tasks');

  const handleToggleTask = useCallback(async (task: ScheduledTask) => {
    await scheduledTaskService.toggleTask(task.id, !task.enabled);
  }, []);

  const handleDeleteTask = useCallback(async (taskId: string) => {
    if (!confirm(i18nService.t('deleteTaskConfirmMessage'))) return;
    await scheduledTaskService.deleteTask(taskId);
  }, []);

  const handleCreateTask = useCallback(() => {
    dispatch(setViewMode('create'));
  }, [dispatch]);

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
            <button type="button" onClick={() => setActiveTab('tasks')} className={`px-3 py-1 text-xs font-medium ${activeTab === 'tasks' ? 'bg-accent text-white' : 'text-content-secondary hover:bg-surface-hover'}`}>
              {i18nService.t('tasks') || '任务'}
            </button>
            <button type="button" onClick={() => setActiveTab('history')} className={`px-3 py-1 text-xs font-medium ${activeTab === 'history' ? 'bg-accent text-white' : 'text-content-secondary hover:bg-surface-hover'}`}>
              {i18nService.t('history') || '历史'}
            </button>
          </div>
          <button type="button" onClick={handleCreateTask} className="px-3 py-1.5 rounded-lg text-xs text-white bg-accent hover:bg-accent-hover">
            + {i18nService.t('newTask') || '新建任务'}
          </button>
        </div>
      </div>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-4xl mx-auto px-4 py-6">
          {activeTab === 'tasks' ? (
            <div className="space-y-2">
              {tasks.length === 0 ? (
                <div className="text-center py-12 text-sm text-content-secondary">{i18nService.t('noScheduledTasks') || '暂无定时任务'}</div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-content-tertiary text-left">
                      <th className="pb-2 font-medium text-xs">{i18nService.t('taskName') || '任务名称'}</th>
                      <th className="pb-2 font-medium text-xs">{i18nService.t('schedule') || '执行计划'}</th>
                      <th className="pb-2 font-medium text-xs">{i18nService.t('status') || '状态'}</th>
                      <th className="pb-2 font-medium text-xs w-20"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => (
                      <tr key={task.id} className="border-b border-border/50 hover:bg-surface-hover/50 cursor-pointer" onClick={() => dispatch(selectTask(task.id))}>
                        <td className="py-3 text-content">{task.name}</td>
                        <td className="py-3 text-content-secondary text-xs font-mono">
                          {task.schedule.type === 'cron' ? task.schedule.expression : task.schedule.type === 'interval' ? `${task.schedule.value}${task.schedule.unit}` : task.schedule.type === 'at' ? task.schedule.datetime : '-'}
                        </td>
                        <td className="py-3">
                          <button type="button" role="switch" aria-checked={task.enabled} onClick={(e) => { e.stopPropagation(); handleToggleTask(task); }}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full ${task.enabled ? 'bg-accent' : 'bg-content-tertiary/40'}`}>
                            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${task.enabled ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
                          </button>
                        </td>
                        <td className="py-3 text-right">
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id); }} className="text-danger/60 hover:text-danger">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /></svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <div className="text-center py-12 text-sm text-content-secondary">{i18nService.t('runHistory') || '运行历史'} - Coming soon</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ScheduledTasksView;

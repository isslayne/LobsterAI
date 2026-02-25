import React, { useCallback, useState, useMemo, useRef, useEffect } from 'react';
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
    case 'cron': {
      const expr = schedule.expression ?? '';
      const parts = expr.trim().split(/\s+/);
      if (parts.length >= 5) {
        const [min, hour, dom, , dow] = parts;
        const timeStr = `${hour.padStart(2, '0')}:${min.padStart(2, '0')}`;
        const weekdayKeys: Record<number, string> = {
          0: 'scheduledTasksFormWeekSun', 1: 'scheduledTasksFormWeekMon', 2: 'scheduledTasksFormWeekTue',
          3: 'scheduledTasksFormWeekWed', 4: 'scheduledTasksFormWeekThu', 5: 'scheduledTasksFormWeekFri',
          6: 'scheduledTasksFormWeekSat',
        };
        if (dow !== '*' && dom === '*') {
          const dayNum = parseInt(dow) || 0;
          const dayLabel = i18nService.t(weekdayKeys[dayNum] ?? 'scheduledTasksFormWeekSun');
          return `${i18nService.t('scheduledTasksFormScheduleModeWeekly')} · ${dayLabel} ${timeStr}`;
        }
        if (dom !== '*' && dow === '*') {
          return `${i18nService.t('scheduledTasksFormScheduleModeMonthly')} · ${dom}${i18nService.t('scheduledTasksFormMonthDaySuffix')} ${timeStr}`;
        }
        return `${i18nService.t('scheduledTasksFormScheduleModeDaily')} · ${timeStr}`;
      }
      return expr;
    }
    default:
      return '-';
  }
}

function getTaskOperationalStatus(task: ScheduledTask) {
  if (task.state.runningAtMs) {
    return {
      label: i18nService.t('scheduledTasksStatusExecuting'),
      dotColor: '#7C6EF6',
      textColor: '#7C6EF6',
      bg: 'rgba(124,110,246,0.08)',
    };
  }
  if (task.enabled) {
    return {
      label: i18nService.t('scheduledTasksStatusActive'),
      dotColor: '#3AC075',
      textColor: '#3AC075',
      bg: 'rgba(58,192,117,0.08)',
    };
  }
  return {
    label: i18nService.t('scheduledTasksStatusPaused'),
    dotColor: '#F0A030',
    textColor: '#F0A030',
    bg: 'rgba(240,160,48,0.08)',
  };
}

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

  // Sub-view transition animation state
  const [subViewExiting, setSubViewExiting] = useState(false);

  // Hover menu state
  const [menuTaskId, setMenuTaskId] = useState<string | null>(null);
  const [menuExiting, setMenuExiting] = useState(false);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Keep last known task during exit animation so content doesn't flicker away
  const menuTaskRef = useRef<ScheduledTask | null>(null);

  useEffect(() => {
    return () => { if (closeTimerRef.current) clearTimeout(closeTimerRef.current); };
  }, []);

  const openMenu = useCallback((taskId: string, buttonEl: HTMLElement) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    const rect = buttonEl.getBoundingClientRect();
    setMenuPos({ x: rect.right - 140, y: rect.bottom + 2 });
    setMenuTaskId(taskId);
    setMenuExiting(false);
  }, []);

  const startCloseMenu = useCallback(() => {
    closeTimerRef.current = setTimeout(() => {
      setMenuExiting(true);
    }, 120);
  }, []);

  const cancelCloseMenu = useCallback(() => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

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

  const handleSubViewBack = useCallback(() => {
    setSubViewExiting(true);
  }, []);

  const handleSubViewExitEnd = useCallback(() => {
    setSubViewExiting(false);
    dispatch(selectTask(null));
    dispatch(setViewMode('list'));
  }, [dispatch]);

  const handleTabChange = useCallback((tab: 'tasks' | 'history') => {
    setActiveTab(tab);
    if (tab === 'history') {
      dispatch(setViewMode('allRuns'));
    } else {
      dispatch(setViewMode('list'));
    }
  }, [dispatch]);

  // Sub-views (form, detail) with enter/exit animations
  if (viewMode === 'create' || viewMode === 'edit' || viewMode === 'detail') {
    return (
      <div
        key={subViewExiting ? 'exiting' : viewMode}
        className={`flex-1 flex flex-col bg-base h-full ${subViewExiting ? 'animate-panel-slide-out' : 'animate-panel-slide-in'}`}
        onAnimationEnd={subViewExiting ? handleSubViewExitEnd : undefined}
      >
        {viewMode === 'create' && (
          <TaskForm onBack={handleSubViewBack} isSidebarCollapsed={isSidebarCollapsed} isCollapsing={isCollapsing} onToggleSidebar={onToggleSidebar} />
        )}
        {viewMode === 'edit' && selectedTask && (
          <TaskForm task={selectedTask} onBack={handleSubViewBack} isSidebarCollapsed={isSidebarCollapsed} isCollapsing={isCollapsing} onToggleSidebar={onToggleSidebar} />
        )}
        {viewMode === 'detail' && selectedTask && (
          <TaskDetail task={selectedTask} onBack={handleSubViewBack} isSidebarCollapsed={isSidebarCollapsed} isCollapsing={isCollapsing} onToggleSidebar={onToggleSidebar} />
        )}
      </div>
    );
  }

  if (viewMode === 'allRuns' && selectedTaskId) {
    return (
      <div className="flex-1 flex flex-col bg-base h-full">
        <TaskRunHistory taskId={selectedTaskId} />
      </div>
    );
  }

  // Track current menu task for exit animation continuity
  const currentMenuTask = tasks.find(t => t.id === menuTaskId) ?? null;
  if (currentMenuTask) menuTaskRef.current = currentMenuTask;
  const displayMenuTask = currentMenuTask ?? menuTaskRef.current;

  // Main list/history view
  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Topbar */}
      <div className="draggable relative flex h-12 items-center justify-between px-4 border-b border-border shrink-0">
        <div
          className="flex items-center gap-3"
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
        <div className="non-draggable">
          <button
            type="button"
            onClick={handleCreateTask}
            className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg text-[13px] transition-colors bg-[rgba(124,110,246,0.09)] hover:bg-[rgba(124,110,246,0.15)]"
            style={{
              border: '1px solid rgba(124,110,246,0.25)',
              color: '#C4BFFA',
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {i18nService.t('scheduledTasksNewTask')}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
      <div className="px-4 pt-3 pb-4 flex flex-col gap-3">

        {/* Tabs */}
        <div className="flex border-b border-[#2A2C40]">
          <button
            type="button"
            onClick={() => handleTabChange('tasks')}
            className={`h-10 px-4 text-[13px] transition-colors -mb-px ${
              activeTab === 'tasks'
                ? 'font-semibold text-accent border-b-2 border-accent'
                : 'font-normal text-content-secondary hover:text-content'
            }`}
          >
            {i18nService.t('scheduledTasksTabTasks')}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('history')}
            className={`h-10 px-4 text-[13px] transition-colors -mb-px ${
              activeTab === 'history'
                ? 'font-semibold text-accent border-b-2 border-accent'
                : 'font-normal text-content-secondary hover:text-content'
            }`}
          >
            {i18nService.t('scheduledTasksTabHistory')}
          </button>
        </div>

        {/* Content */}
        {activeTab === 'tasks' ? (
          tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="text-content-tertiary mb-4" style={{ opacity: 0.4 }}>
                <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
              </svg>
              <p className="text-sm text-content-secondary mb-1">{i18nService.t('scheduledTasksEmptyState')}</p>
              <p className="text-xs text-content-tertiary">{i18nService.t('scheduledTasksEmptyHint')}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#2A2C40] bg-[#1C1E2C] overflow-hidden">
              <table className="w-full">
                <colgroup>
                  <col style={{ width: '43%' }} />
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '13%' }} />
                </colgroup>
                <thead>
                  <tr className="h-11 border-b border-[#2A2C40]">
                    <th className="pl-5 text-[11px] font-semibold text-content-secondary tracking-wider text-left">
                      {i18nService.t('scheduledTasksListColTitle')}
                    </th>
                    <th className="text-[12px] font-normal text-content-secondary text-left">
                      {i18nService.t('scheduledTasksListColSchedule')}
                    </th>
                    <th className="text-[11px] font-semibold text-content-secondary tracking-wider text-left">
                      {i18nService.t('scheduledTasksListColStatus')}
                    </th>
                    <th className="text-[11px] font-semibold text-content-secondary tracking-wider text-left">
                      {i18nService.t('scheduledTasksListColMore')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => {
                    const status = getTaskOperationalStatus(task);
                    return (
                      <tr
                        key={task.id}
                        className="h-14 border-b border-[#2A2C40] last:border-0 cursor-pointer transition-colors hover:bg-white/[0.03]"
                        onClick={() => handleViewTask(task.id)}
                      >
                        <td className="pl-5 text-[13px] font-medium text-content-secondary">
                          {task.name}
                        </td>
                        <td className="text-[12px] text-content-secondary">
                          {formatScheduleLabel(task.schedule)}
                        </td>
                        <td>
                          <span
                            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px]"
                            style={{ background: status.bg, color: status.textColor }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ background: status.dotColor }}
                            />
                            {status.label}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            onMouseEnter={(e) => openMenu(task.id, e.currentTarget)}
                            onMouseLeave={startCloseMenu}
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 rounded-md transition-colors hover:bg-white/10"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#5C5E76' }}>
                              <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <AllRunsHistory />
        )}
      </div>
      </div>

      {/* Context menu (fixed positioning to escape overflow-hidden, hover-triggered) */}
      {(menuTaskId || menuExiting) && menuPos && displayMenuTask && (
        <>
          <div
            onMouseEnter={cancelCloseMenu}
            onMouseLeave={startCloseMenu}
            onAnimationEnd={() => {
              if (menuExiting) {
                setMenuTaskId(null);
                setMenuPos(null);
                setMenuExiting(false);
                menuTaskRef.current = null;
              }
            }}
            className={`fixed z-50 w-[140px] rounded-lg py-1 ${menuExiting ? 'animate-popover-out' : 'animate-popover-in'}`}
            style={{
              left: menuPos.x,
              top: menuPos.y,
              background: '#232536',
              border: '1px solid #33354C',
              boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
            }}
          >
            {/* 第一项：动态 - enabled → 暂停；disabled → 启动 */}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); handleToggleTask(displayMenuTask, e); setMenuExiting(true); }}
              className="w-full flex items-center gap-2 h-9 px-3 text-xs hover:bg-white/[0.06] transition-colors"
              style={{ color: displayMenuTask.enabled ? '#F0A030' : '#3AC075' }}
            >
              {displayMenuTask.enabled ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
              )}
              {displayMenuTask.enabled ? i18nService.t('scheduledTasksPauseTask') : i18nService.t('scheduledTasksStartTask')}
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); handleRunNow(displayMenuTask.id, e); setMenuExiting(true); }}
              disabled={!!displayMenuTask.state.runningAtMs}
              className="w-full flex items-center gap-2 h-9 px-3 text-xs hover:bg-white/[0.06] transition-colors disabled:opacity-40"
              style={{ color: '#EAEAF0' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>
              {i18nService.t('scheduledTasksRun')}
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); handleEditTask(displayMenuTask.id, e); setMenuExiting(true); }}
              className="w-full flex items-center gap-2 h-9 px-3 text-xs hover:bg-white/[0.06] transition-colors"
              style={{ color: '#EAEAF0' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
              {i18nService.t('scheduledTasksEdit')}
            </button>
            <button
              type="button"
              onClick={(e) => { handleRequestDelete(displayMenuTask.id, displayMenuTask.name, e); setMenuExiting(true); }}
              className="w-full flex items-center gap-2 h-9 px-3 text-xs hover:bg-white/[0.06] transition-colors"
              style={{ color: '#F06060' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" /></svg>
              {i18nService.t('scheduledTasksDelete')}
            </button>
          </div>
        </>
      )}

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

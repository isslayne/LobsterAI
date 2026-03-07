import React, { useEffect, useState, useCallback, useMemo } from 'react';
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
    case 'cron': {
      const expr = schedule.expression ?? '';
      const parts = expr.trim().split(/\s+/);
      if (parts.length >= 5) {
        const [min, hour, dom, , dow] = parts;
        const timeStr = `${hour.padStart(2, '0')}:${min.padStart(2, '0')}`;
        const weekdayKeys: Record<number, string> = {
          0: 'scheduledTasksFormWeekSun', 1: 'scheduledTasksFormWeekMon',
          2: 'scheduledTasksFormWeekTue', 3: 'scheduledTasksFormWeekWed',
          4: 'scheduledTasksFormWeekThu', 5: 'scheduledTasksFormWeekFri',
          6: 'scheduledTasksFormWeekSat',
        };
        if (dow !== '*' && dom === '*') {
          const dayLabel = weekdayKeys[Number(dow)] ? i18nService.t(weekdayKeys[Number(dow)]) : dow;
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

function formatDuration(ms: number | null): string {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60000);
  const s = Math.round((ms % 60000) / 1000);
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function formatRelativeTime(ms: number): string {
  const diff = Date.now() - ms;
  if (diff < 60000) return `${Math.round(diff / 1000)} 秒前`;
  if (diff < 3600000) return `${Math.round(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.round(diff / 3600000)} 小时前`;
  return new Date(ms).toLocaleDateString();
}

function formatRunTime(startedAt: string): string {
  const d = new Date(startedAt);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const timeStr = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  if (isToday) return `今天 ${timeStr}`;
  return timeStr;
}

function formatRunDate(startedAt: string): string {
  const d = new Date(startedAt);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const dateStr = d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-');
  return `${dateStr}  ${weekdays[d.getDay()]}`;
}

interface StatusInfo {
  label: string;
  color: string;
  iconColor: string;
  iconName: string;
}

function getStatusInfo(task: ScheduledTask): StatusInfo {
  if (task.state.runningAtMs) {
    return { label: i18nService.t('scheduledTasksStatusExecuting'), color: 'var(--t-accent)', iconColor: 'var(--t-accent)', iconName: 'zap' };
  }
  if (!task.enabled) {
    return { label: i18nService.t('scheduledTasksStatusPaused'), color: '#F5A623', iconColor: '#F5A623', iconName: 'pause' };
  }
  if (task.state.lastStatus === 'error') {
    return { label: i18nService.t('scheduledTasksStatusError'), color: '#F06060', iconColor: '#F06060', iconName: 'alert-circle' };
  }
  return { label: i18nService.t('scheduledTasksStatusRunning'), color: '#3AC075', iconColor: '#3AC075', iconName: 'circle-check' };
}

interface RunBadgeStyle {
  dotColor: string;
  textColor: string;
  bg: string;
  border: string;
}

function getRunBadgeStyle(status: string): RunBadgeStyle {
  if (status === 'success') {
    return { dotColor: '#3AC075', textColor: '#3AC075', bg: 'rgba(58,192,117,0.08)', border: 'rgba(58,192,117,0.18)' };
  }
  if (status === 'error') {
    return { dotColor: '#F06060', textColor: '#F06060', bg: 'rgba(240,96,96,0.08)', border: 'rgba(240,96,96,0.18)' };
  }
  return { dotColor: 'var(--t-accent)', textColor: 'var(--t-accent)', bg: 'var(--t-accent-bg)', border: 'var(--t-accent-bg-hover)' };
}

interface TaskDetailProps {
  task: ScheduledTask;
  isSidebarCollapsed?: boolean;
  isCollapsing?: boolean;
  onToggleSidebar?: () => void;
  onBack?: () => void;
}

const TaskDetail: React.FC<TaskDetailProps> = ({ task, isSidebarCollapsed, isCollapsing, onToggleSidebar, onBack }) => {
  const isMac = window.electron.platform === 'darwin';
  const dispatch = useDispatch();
  const runs = useSelector((state: RootState) => state.scheduledTask.runs[task.id] ?? []);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'success' | 'error'>('all');

  useEffect(() => {
    scheduledTaskService.loadRuns(task.id);
  }, [task.id]);

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
    } else {
      dispatch(selectTask(null));
      dispatch(setViewMode('list'));
    }
  }, [onBack, dispatch]);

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

  // Stats computation
  const stats = useMemo(() => {
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    const completedRuns = runs.filter((r: ScheduledTaskRun) => r.status !== 'running');
    const recentRuns = completedRuns.filter((r: ScheduledTaskRun) => new Date(r.startedAt).getTime() > thirtyDaysAgo);
    const successCount = recentRuns.filter((r: ScheduledTaskRun) => r.status === 'success').length;
    const totalRecent = recentRuns.length;
    const rate = totalRecent > 0 ? Math.round(successCount / totalRecent * 100) : 0;

    const durRuns = completedRuns.filter((r: ScheduledTaskRun) => r.durationMs !== null);
    const avgMs = durRuns.length > 0 ? durRuns.reduce((s: number, r: ScheduledTaskRun) => s + r.durationMs!, 0) / durRuns.length : null;
    const minMs = durRuns.length > 0 ? Math.min(...durRuns.map((r: ScheduledTaskRun) => r.durationMs!)) : null;
    const maxMs = durRuns.length > 0 ? Math.max(...durRuns.map((r: ScheduledTaskRun) => r.durationMs!)) : null;

    return { successCount, totalRecent, rate, avgMs, minMs, maxMs };
  }, [runs]);

  const filteredRuns = useMemo(() => {
    if (filter === 'all') return runs;
    if (filter === 'success') return runs.filter((r: ScheduledTaskRun) => r.status === 'success');
    return runs.filter((r: ScheduledTaskRun) => r.status === 'error');
  }, [runs, filter]);

  const statusInfo = getStatusInfo(task);

  const execModeLabel = task.executionMode === 'auto'
    ? i18nService.t('scheduledTasksDetailModeAuto')
    : task.executionMode === 'local'
      ? i18nService.t('scheduledTasksDetailModeLocal')
      : i18nService.t('scheduledTasksDetailModeSandbox');

  const notifyLabel = task.notifyPlatforms && task.notifyPlatforms.length > 0
    ? task.notifyPlatforms.join(' · ')
    : i18nService.t('scheduledTasksDetailNoNotify');

  const nextRunStr = task.state.nextRunAtMs
    ? new Date(task.state.nextRunAtMs).toLocaleString()
    : '-';

  const lastRunStr = task.state.lastRunAtMs
    ? formatRelativeTime(task.state.lastRunAtMs)
    : '-';

  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Topbar */}
      <div
        className="draggable relative flex h-14 items-center shrink-0"
        style={{ paddingRight: 32, borderBottom: '1px solid #2A2C40' }}
      >
        {/* Left: animated padding wrapper */}
        <div
          className="flex items-center gap-3 min-w-0"
          style={{
            paddingLeft: isMac ? (isCollapsing ? '128px' : '32px') : (isCollapsing ? '72px' : '32px'),
            transition: 'padding-left 300ms ease-in-out',
          }}
        >
          {isSidebarCollapsed && (
            <div className={`non-draggable absolute inset-y-0 flex items-center ${isMac ? 'left-[68px]' : 'left-[16px]'}`}>
              <button
                type="button"
                onClick={onToggleSidebar}
                className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" />
                </svg>
              </button>
            </div>
          )}
          {/* Back button */}
          <button
            type="button"
            onClick={handleBack}
            className="non-draggable shrink-0 flex items-center justify-center transition-opacity hover:opacity-80"
            style={{ width: 32, height: 32, borderRadius: 8, background: '#1C1E2C', border: '1px solid #2A2C40' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8E90A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>

          {/* Title */}
          <span className="non-draggable" style={{ fontSize: 16, fontWeight: 600, color: '#EAEAF0', flexShrink: 0 }}>{task.name}</span>
        </div>

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Action buttons */}
        <div className="non-draggable flex items-center" style={{ gap: 8 }}>
          {/* Run Now */}
          <button
            type="button"
            onClick={handleRunNow}
            disabled={!!task.state.runningAtMs}
            className="flex items-center transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{ height: 32, borderRadius: 8, background: 'var(--t-accent)', padding: '0 14px', gap: 6 }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="white">
              <polygon points="5,3 19,12 5,21" />
            </svg>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#FFFFFF' }}>{i18nService.t('scheduledTasksRun')}</span>
          </button>

          {/* Pause / Resume */}
          <button
            type="button"
            onClick={handleToggle}
            className="flex items-center transition-colors hover:opacity-80"
            style={{ height: 32, borderRadius: 8, background: '#1C1E2C', border: '1px solid #2A2C40', padding: '0 12px', gap: 6 }}
          >
            {task.enabled ? (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="#8E90A6">
                  <rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" />
                </svg>
                <span style={{ fontSize: 13, color: '#8E90A6' }}>{i18nService.t('scheduledTasksPause')}</span>
              </>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="#8E90A6">
                  <polygon points="5,3 19,12 5,21" />
                </svg>
                <span style={{ fontSize: 13, color: '#8E90A6' }}>{i18nService.t('scheduledTasksResume')}</span>
              </>
            )}
          </button>

          {/* Edit */}
          <button
            type="button"
            onClick={handleEdit}
            className="flex items-center transition-colors hover:opacity-80"
            style={{ height: 32, borderRadius: 8, background: '#1C1E2C', border: '1px solid #2A2C40', padding: '0 12px', gap: 6 }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8E90A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            <span style={{ fontSize: 13, color: '#8E90A6' }}>{i18nService.t('scheduledTasksEdit')}</span>
          </button>

          {/* Delete */}
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="flex items-center justify-center transition-colors hover:opacity-80"
            style={{ width: 32, height: 32, borderRadius: 8, background: '#1C1E2C', border: '1px solid #2A2C40' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8E90A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto min-h-0" style={{ padding: '20px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* statRow */}
        <div className="flex" style={{ gap: 12 }}>
          {/* stat-status */}
          <div className="flex-1 flex flex-col" style={{ borderRadius: 12, background: '#161822', border: '1px solid #2A2C40', padding: '16px 18px', gap: 10 }}>
            <div className="flex items-center" style={{ gap: 8 }}>
              <div className="flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: 8, background: `${statusInfo.iconColor}14`, border: `1px solid ${statusInfo.iconColor}30` }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={statusInfo.iconColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {statusInfo.iconName === 'circle-check' && <><circle cx="12" cy="12" r="10" /><path d="M9 12l2 2 4-4" /></>}
                  {statusInfo.iconName === 'pause' && <><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></>}
                  {statusInfo.iconName === 'alert-circle' && <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></>}
                  {statusInfo.iconName === 'zap' && <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill={statusInfo.iconColor} stroke="none" />}
                </svg>
              </div>
              <span style={{ fontSize: 11, fontWeight: 500, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailStatStatus')}</span>
            </div>
            <div className="flex items-center" style={{ gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: statusInfo.color, flexShrink: 0 }} />
              <span style={{ fontSize: 18, fontWeight: 600, color: statusInfo.color }}>{statusInfo.label}</span>
            </div>
            <span style={{ fontSize: 11, color: '#5C5E76' }}>
              {task.state.nextRunAtMs
                ? `${i18nService.t('scheduledTasksDetailNextRunSub')} ${nextRunStr}`
                : '-'}
            </span>
          </div>

          {/* stat-rate */}
          <div className="flex-1 flex flex-col" style={{ borderRadius: 12, background: '#161822', border: '1px solid #2A2C40', padding: '16px 18px', gap: 10 }}>
            <div className="flex items-center" style={{ gap: 8 }}>
              <div className="flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--t-accent-bg)', border: '1px solid var(--t-accent-bg-hover)' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--t-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" />
                </svg>
              </div>
              <span style={{ fontSize: 11, fontWeight: 500, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailStatRate')}</span>
            </div>
            <span style={{ fontSize: 24, fontWeight: 700, color: '#EAEAF0' }}>{stats.totalRecent > 0 ? `${stats.rate}%` : '-'}</span>
            <div style={{ height: 4, borderRadius: 2, background: '#2A2C40', overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 2, background: 'var(--t-accent)', width: `${stats.rate}%`, transition: 'width 0.3s' }} />
            </div>
            <span style={{ fontSize: 11, color: '#5C5E76' }}>
              {stats.totalRecent > 0 ? `${stats.successCount} / ${stats.totalRecent} 次成功` : '-'}
            </span>
          </div>

          {/* stat-time */}
          <div className="flex-1 flex flex-col" style={{ borderRadius: 12, background: '#161822', border: '1px solid #2A2C40', padding: '16px 18px', gap: 10 }}>
            <div className="flex items-center" style={{ gap: 8 }}>
              <div className="flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(245,166,35,0.09)', border: '1px solid rgba(245,166,35,0.19)' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <span style={{ fontSize: 11, fontWeight: 500, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailStatDuration')}</span>
            </div>
            <span style={{ fontSize: 24, fontWeight: 700, color: '#EAEAF0' }}>{formatDuration(stats.avgMs)}</span>
            <span style={{ fontSize: 11, color: '#5C5E76' }}>
              {stats.minMs !== null && stats.maxMs !== null
                ? `${i18nService.t('scheduledTasksDetailFastest')} ${formatDuration(stats.minMs)} · ${i18nService.t('scheduledTasksDetailSlowest')} ${formatDuration(stats.maxMs)}`
                : '-'}
            </span>
          </div>

          {/* stat-total */}
          <div className="flex-1 flex flex-col" style={{ borderRadius: 12, background: '#161822', border: '1px solid #2A2C40', padding: '16px 18px', gap: 10 }}>
            <div className="flex items-center" style={{ gap: 8 }}>
              <div className="flex items-center justify-center" style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(74,158,255,0.09)', border: '1px solid rgba(74,158,255,0.19)' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#4A9EFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                </svg>
              </div>
              <span style={{ fontSize: 11, fontWeight: 500, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailStatTotal')}</span>
            </div>
            <span style={{ fontSize: 24, fontWeight: 700, color: '#EAEAF0' }}>{runs.length}</span>
            <span style={{ fontSize: 11, color: '#5C5E76' }}>
              {task.state.lastRunAtMs
                ? `${i18nService.t('scheduledTasksDetailLastRunSub')} ${lastRunStr}`
                : '-'}
            </span>
          </div>
        </div>

        {/* configBar */}
        <div className="flex items-center" style={{ borderRadius: 10, background: '#161822', border: '1px solid #2A2C40', padding: '0 4px' }}>
          {/* 计划时间 */}
          <div className="flex items-center flex-1" style={{ height: 44, padding: '0 16px', gap: 8 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#5C5E76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/>
              <path d="M16 2v4"/><path d="M8 2v4"/>
              <path d="M3 10h5"/>
              <circle cx="16" cy="16" r="6"/>
              <path d="M16 14v2.2l1.6 1"/>
            </svg>
            <span style={{ fontSize: 12, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailConfigSchedule')}</span>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 12, fontWeight: 500, color: '#EAEAF0' }}>{formatScheduleLabel(task.schedule)}</span>
          </div>

          <div style={{ width: 1, height: 20, background: '#2A2C40', flexShrink: 0 }} />

          {/* 到期时间 */}
          <div className="flex items-center flex-1" style={{ height: 44, padding: '0 16px', gap: 8 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#5C5E76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /><line x1="17" y1="14" x2="7" y2="14" />
            </svg>
            <span style={{ fontSize: 12, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailExpiresAt')}</span>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 12, fontWeight: 500, color: '#EAEAF0' }}>
              {task.expiresAt ? new Date(task.expiresAt).toLocaleDateString() : i18nService.t('scheduledTasksDetailNeverExpires')}
            </span>
          </div>

          <div style={{ width: 1, height: 20, background: '#2A2C40', flexShrink: 0 }} />

          {/* 执行模式 */}
          <div className="flex items-center flex-1" style={{ height: 44, padding: '0 16px', gap: 8 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#5C5E76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="2" /><rect x="9" y="9" width="6" height="6" /><line x1="9" y1="2" x2="9" y2="4" /><line x1="15" y1="2" x2="15" y2="4" /><line x1="9" y1="20" x2="9" y2="22" /><line x1="15" y1="20" x2="15" y2="22" /><line x1="20" y1="9" x2="22" y2="9" /><line x1="20" y1="14" x2="22" y2="14" /><line x1="2" y1="9" x2="4" y2="9" /><line x1="2" y1="14" x2="4" y2="14" />
            </svg>
            <span style={{ fontSize: 12, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailConfigMode')}</span>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 12, fontWeight: 500, color: '#EAEAF0' }}>{execModeLabel}</span>
          </div>

          <div style={{ width: 1, height: 20, background: '#2A2C40', flexShrink: 0 }} />

          {/* 通知方式 */}
          <div className="flex items-center flex-1" style={{ height: 44, padding: '0 16px', gap: 8 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#5C5E76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" />
            </svg>
            <span style={{ fontSize: 12, color: '#5C5E76' }}>{i18nService.t('scheduledTasksDetailConfigNotify')}</span>
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 12, fontWeight: 500, color: '#EAEAF0' }}>{notifyLabel}</span>
          </div>
        </div>

        {/* histCard */}
        <div className="flex flex-col overflow-hidden" style={{ borderRadius: 12, background: '#161822', border: '1px solid #2A2C40', minHeight: 0, flex: 1 }}>
          {/* histHead */}
          <div className="flex items-center shrink-0" style={{ height: 48, padding: '0 20px', gap: 10, borderBottom: '1px solid #2A2C40' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5C5E76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
              <path d="M3 3v5h5"/>
              <path d="M12 7v5l4 2"/>
            </svg>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#EAEAF0' }}>{i18nService.t('scheduledTasksDetailHistory')}</span>
            <div style={{ flex: 1 }} />
            {/* Filter buttons */}
            {(['all', 'success', 'error'] as const).map((f) => {
              const isActive = filter === f;
              const labelKey = f === 'all' ? 'scheduledTasksDetailFilterAll' : f === 'success' ? 'scheduledTasksDetailFilterSuccess' : 'scheduledTasksDetailFilterFail';
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className="flex items-center transition-colors"
                  style={{
                    height: 28, borderRadius: 6, padding: '0 12px',
                    background: isActive ? 'var(--t-accent-bg)' : '#1C1E2C',
                    border: `1px solid ${isActive ? 'var(--t-accent-border)' : '#2A2C40'}`,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: isActive ? 500 : 400, color: isActive ? 'var(--t-accent-pale)' : '#5C5E76' }}>
                    {i18nService.t(labelKey)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* histList */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {filteredRuns.length === 0 ? (
              <div className="flex items-center justify-center h-full" style={{ minHeight: 120 }}>
                <span style={{ fontSize: 13, color: '#5C5E76' }}>{i18nService.t('scheduledTasksNoRuns')}</span>
              </div>
            ) : (
              filteredRuns.map((run: ScheduledTaskRun) => {
                const badge = getRunBadgeStyle(run.status);
                const triggerLabel = run.trigger === 'manual'
                  ? i18nService.t('scheduledTasksDetailTriggerManual')
                  : i18nService.t('scheduledTasksDetailTriggerScheduled');
                const statusLabel = run.status === 'success'
                  ? i18nService.t('scheduledTasksStatusSuccess')
                  : run.status === 'error'
                    ? i18nService.t('scheduledTasksStatusError')
                    : i18nService.t('scheduledTasksStatusExecuting');

                return (
                  <div
                    key={run.id}
                    className="flex items-center shrink-0"
                    style={{ height: 56, padding: '0 20px', borderBottom: '1px solid #2A2C40' }}
                  >
                    {/* timeCol */}
                    <div className="flex flex-col shrink-0" style={{ width: 200, gap: 2 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#EAEAF0' }}>{formatRunTime(run.startedAt)}</span>
                      <span style={{ fontSize: 11, color: '#5C5E76' }}>{formatRunDate(run.startedAt)}</span>
                    </div>

                    {/* durCol */}
                    <div className="flex items-center shrink-0" style={{ width: 120, gap: 6 }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#5C5E76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                      </svg>
                      <span style={{ fontSize: 12, color: '#8E90A6' }}>{formatDuration(run.durationMs)}</span>
                    </div>

                    {/* trigCol */}
                    <div className="flex items-center shrink-0" style={{ width: 120, gap: 6 }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#5C5E76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/>
                        <path d="M16 2v4"/><path d="M8 2v4"/>
                        <path d="M3 10h5"/>
                        <circle cx="16" cy="16" r="6"/>
                        <path d="M16 14v2.2l1.6 1"/>
                      </svg>
                      <span style={{ fontSize: 12, color: '#8E90A6' }}>{triggerLabel}</span>
                    </div>

                    {/* Spacer */}
                    <div style={{ flex: 1 }} />

                    {/* statusBadge */}
                    <div
                      className="flex items-center shrink-0"
                      style={{ height: 24, borderRadius: 6, padding: '0 10px', gap: 5, background: badge.bg, border: `1px solid ${badge.border}` }}
                    >
                      <div style={{ width: 5, height: 5, borderRadius: '50%', background: badge.dotColor, flexShrink: 0 }} />
                      <span style={{ fontSize: 11, fontWeight: 500, color: badge.textColor }}>{statusLabel}</span>
                    </div>

                    {/* viewBtn */}
                    {run.sessionId && (
                      <button
                        type="button"
                        onClick={() => {
                          window.dispatchEvent(new CustomEvent('scheduledTask:viewSession', {
                            detail: { sessionId: run.sessionId },
                          }));
                        }}
                        className="flex items-center shrink-0 ml-2 transition-opacity hover:opacity-80"
                        style={{ height: 28, borderRadius: 6, padding: '0 12px', gap: 5, background: 'var(--t-accent-bg)', border: '1px solid var(--t-accent-border)' }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--t-accent-pale)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                        </svg>
                        <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--t-accent-pale)' }}>{i18nService.t('scheduledTasksViewSession')}</span>
                      </button>
                    )}
                  </div>
                );
              })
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

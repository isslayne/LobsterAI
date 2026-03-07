import React, { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { setViewMode } from '../../store/slices/scheduledTaskSlice';
import { scheduledTaskService } from '../../services/scheduledTask';
import { i18nService } from '../../services/i18n';
import type { ScheduledTask, Schedule, ScheduledTaskInput, NotifyPlatform, NotifyContentType } from '../../types/scheduledTask';

type ScheduleMode = 'once' | 'daily' | 'weekly' | 'monthly';

const NOTIFY_PLATFORMS: NotifyPlatform[] = ['dingtalk', 'feishu', 'telegram', 'discord'];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function parseScheduleToUI(schedule: Schedule): {
  mode: ScheduleMode;
  date: string;
  time: string;
  weekday: number;
  monthDay: number;
  cronExpression: string;
} {
  const defaults = { mode: 'once' as ScheduleMode, date: '', time: '09:00', weekday: 1, monthDay: 1, cronExpression: '' };

  if (schedule.type === 'at') {
    const dt = schedule.datetime ?? '';
    if (dt.includes('T')) {
      return { ...defaults, mode: 'once', date: dt.slice(0, 10), time: dt.slice(11, 16) };
    }
    return { ...defaults, mode: 'once', date: dt.slice(0, 10) };
  }

  if (schedule.type === 'cron' && schedule.expression) {
    const parts = schedule.expression.trim().split(/\s+/);
    if (parts.length >= 5) {
      const [min, hour, dom, , dow] = parts;
      const timeStr = `${hour.padStart(2, '0')}:${min.padStart(2, '0')}`;

      if (dow !== '*' && dom === '*') {
        return { ...defaults, mode: 'weekly', time: timeStr, weekday: parseInt(dow) || 0, cronExpression: schedule.expression };
      }
      if (dom !== '*' && dow === '*') {
        return { ...defaults, mode: 'monthly', time: timeStr, monthDay: parseInt(dom) || 1, cronExpression: schedule.expression };
      }
      return { ...defaults, mode: 'daily', time: timeStr, cronExpression: schedule.expression };
    }
  }

  if (schedule.type === 'interval') {
    return { ...defaults, mode: 'daily' };
  }

  return defaults;
}

function describeCron(expression: string): string {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) return '';
  const [min, hour, dom, , dow] = parts;
  const timeStr = `${hour.padStart(2, '0')}:${min.padStart(2, '0')}`;

  if (dow !== '*' && dom === '*') {
    const dayNames: Record<string, string> = { '0': '日', '1': '一', '2': '二', '3': '三', '4': '四', '5': '五', '6': '六' };
    return `每周${dayNames[dow] || dow} ${timeStr}`;
  }
  if (dom !== '*' && dow === '*') {
    return `每月${dom}日 ${timeStr}`;
  }
  if (dom === '*' && dow === '*') {
    return `每天 ${timeStr}`;
  }
  return expression;
}

interface TaskFormProps {
  task?: ScheduledTask | null;
  isSidebarCollapsed?: boolean;
  isCollapsing?: boolean;
  onToggleSidebar?: () => void;
  onBack?: () => void;
}

const TaskForm: React.FC<TaskFormProps> = ({ task, isSidebarCollapsed, isCollapsing, onToggleSidebar, onBack }) => {
  const isMac = window.electron.platform === 'darwin';
  const dispatch = useDispatch();
  const coworkConfig = useSelector((state: RootState) => state.cowork.config);
  const defaultWorkingDirectory = coworkConfig?.workingDirectory ?? '';
  const isEdit = !!task;

  const parsed = task ? parseScheduleToUI(task.schedule) : null;

  const [name, setName] = useState(task?.name ?? '');
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>(parsed?.mode ?? 'once');
  const [scheduleDate, setScheduleDate] = useState(parsed?.date ?? '');
  const [scheduleTime, setScheduleTime] = useState(parsed?.time ?? '09:00');
  const [weekday, setWeekday] = useState(parsed?.weekday ?? 1);
  const [monthDay, setMonthDay] = useState(parsed?.monthDay ?? 1);
  const [prompt, setPrompt] = useState(task?.prompt ?? '');
  const [workingDirectory, setWorkingDirectory] = useState(task?.workingDirectory ?? '');
  const [executionMode, setExecutionMode] = useState<'auto' | 'local' | 'sandbox'>(task?.executionMode ?? 'auto');
  const [expiresAt, setExpiresAt] = useState(task?.expiresAt ?? '');
  const [notifyPlatforms, setNotifyPlatforms] = useState<NotifyPlatform[]>(task?.notifyPlatforms ?? []);
  const [notifyContentType, setNotifyContentType] = useState<NotifyContentType>(task?.notifyContentType ?? 'status');
  const [notifyCustomText, setNotifyCustomText] = useState(task?.notifyCustomText ?? '');
  const [notifyDropdownOpen, setNotifyDropdownOpen] = useState(false);
  const notifyDropdownRef = useRef<HTMLDivElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifyDropdownRef.current && !notifyDropdownRef.current.contains(e.target as Node)) {
        setNotifyDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const buildSchedule = (): Schedule => {
    const [hour, min] = scheduleTime.split(':').map(Number);
    switch (scheduleMode) {
      case 'once':
        return { type: 'at', datetime: `${scheduleDate}T${scheduleTime}` };
      case 'daily':
        return { type: 'cron', expression: `${min} ${hour} * * *` };
      case 'weekly':
        return { type: 'cron', expression: `${min} ${hour} * * ${weekday}` };
      case 'monthly':
        return { type: 'cron', expression: `${min} ${hour} ${monthDay} * *` };
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = i18nService.t('scheduledTasksFormValidationNameRequired');
    if (!prompt.trim()) newErrors.prompt = i18nService.t('scheduledTasksFormValidationPromptRequired');
    if (!(workingDirectory.trim() || defaultWorkingDirectory.trim())) {
      newErrors.workingDirectory = i18nService.t('scheduledTasksFormValidationWorkingDirectoryRequired');
    }
    if (scheduleMode === 'once') {
      if (!scheduleDate || !scheduleTime) {
        newErrors.schedule = i18nService.t('scheduledTasksFormValidationDatetimeFuture');
      } else if (new Date(`${scheduleDate}T${scheduleTime}`).getTime() <= Date.now()) {
        newErrors.schedule = i18nService.t('scheduledTasksFormValidationDatetimeFuture');
      }
    }
    if (!scheduleTime) {
      newErrors.schedule = i18nService.t('scheduledTasksFormValidationTimeRequired');
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const input: ScheduledTaskInput = {
        name: name.trim(),
        description: '',
        schedule: buildSchedule(),
        prompt: prompt.trim(),
        workingDirectory: workingDirectory.trim() || defaultWorkingDirectory,
        systemPrompt: '',
        executionMode,
        expiresAt: expiresAt || null,
        notifyPlatforms,
        notifyContentType,
        notifyCustomText,
        enabled: task?.enabled ?? true,
      };
      if (isEdit && task) {
        await scheduledTaskService.updateTaskById(task.id, input);
      } else {
        await scheduledTaskService.createTask(input);
      }
      if (onBack) {
        onBack();
      } else {
        dispatch(setViewMode('list'));
      }
    } catch {
      // Error handled by service
    } finally {
      setSubmitting(false);
    }
  };

  const handleBrowseDirectory = async () => {
    try {
      const result = await window.electron?.dialog?.selectDirectory();
      if (result?.success && result.path) {
        setWorkingDirectory(result.path);
      }
    } catch {
      // ignore
    }
  };

  const handleCancel = () => {
    if (onBack) {
      onBack();
    } else {
      dispatch(setViewMode('list'));
    }
  };

  const weekdayKeys: Record<number, string> = {
    0: 'scheduledTasksFormWeekSun',
    1: 'scheduledTasksFormWeekMon',
    2: 'scheduledTasksFormWeekTue',
    3: 'scheduledTasksFormWeekWed',
    4: 'scheduledTasksFormWeekThu',
    5: 'scheduledTasksFormWeekFri',
    6: 'scheduledTasksFormWeekSat',
  };

  const scheduleModes: ScheduleMode[] = ['once', 'daily', 'weekly', 'monthly'];
  const executionModes: Array<'auto' | 'local' | 'sandbox'> = ['auto', 'local', 'sandbox'];

  const inputClass = 'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-content focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent transition-colors';
  const labelClass = 'block text-sm font-medium text-content mb-1.5';

  // Generate cron preview text
  const cronPreview = (() => {
    if (scheduleMode === 'once') return '';
    const schedule = buildSchedule();
    if (schedule.type === 'cron') return describeCron(schedule.expression);
    return '';
  })();

  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Topbar */}
      <div className="draggable relative flex h-12 items-center border-b border-border shrink-0">
        <div
          className="flex items-center gap-2 min-w-0"
          style={{
            paddingLeft: isMac ? (isCollapsing ? '128px' : '16px') : (isCollapsing ? '72px' : '16px'),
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
          <button
            type="button"
            onClick={handleCancel}
            className="non-draggable h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover transition-colors shrink-0"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5" /><path d="M12 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-sm font-medium text-content">
            {isEdit ? i18nService.t('scheduledTasksFormUpdate') : i18nService.t('scheduledTasksFormCreate')}
          </h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
      <div className="max-w-2xl mx-auto px-6 py-6 space-y-5">

        {/* Name */}
        <div>
          <label className={labelClass}>{i18nService.t('scheduledTasksFormName')}</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
            placeholder={i18nService.t('scheduledTasksFormNamePlaceholder')}
            autoFocus
          />
          {errors.name && <p className="text-danger text-xs mt-1">{errors.name}</p>}
        </div>

        {/* Prompt */}
        <div>
          <label className={labelClass}>{i18nService.t('scheduledTasksFormPrompt')}</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className={inputClass + ' min-h-[120px] resize-y'}
            placeholder={i18nService.t('scheduledTasksFormPromptPlaceholder')}
          />
          {errors.prompt && <p className="text-danger text-xs mt-1">{errors.prompt}</p>}
        </div>

        {/* Schedule */}
        <div>
          <label className={labelClass}>{i18nService.t('scheduledTasksFormScheduleType')}</label>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={scheduleMode}
              onChange={(e) => setScheduleMode(e.target.value as ScheduleMode)}
              className={inputClass}
            >
              {scheduleModes.map((m) => (
                <option key={m} value={m}>
                  {i18nService.t(`scheduledTasksFormScheduleMode${m.charAt(0).toUpperCase() + m.slice(1)}`)}
                </option>
              ))}
            </select>

            {scheduleMode === 'once' ? (
              <input
                type="date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className={inputClass}
                min={new Date().toISOString().slice(0, 10)}
              />
            ) : scheduleMode === 'weekly' ? (
              <select
                value={weekday}
                onChange={(e) => setWeekday(parseInt(e.target.value))}
                className={inputClass}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>{i18nService.t(weekdayKeys[d])}</option>
                ))}
              </select>
            ) : scheduleMode === 'monthly' ? (
              <select
                value={monthDay}
                onChange={(e) => setMonthDay(parseInt(e.target.value))}
                className={inputClass}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>{d}{i18nService.t('scheduledTasksFormMonthDaySuffix')}</option>
                ))}
              </select>
            ) : (
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className={inputClass}
              />
            )}

            {scheduleMode === 'daily' ? (
              <div />
            ) : (
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className={inputClass}
              />
            )}
          </div>
          {cronPreview && (
            <p className="text-xs text-content-secondary mt-1.5">{i18nService.t('scheduledTasksCronPreview')}: {cronPreview}</p>
          )}
          {errors.schedule && <p className="text-danger text-xs mt-1">{errors.schedule}</p>}
        </div>

        {/* Working Directory */}
        <div>
          <label className={labelClass}>{i18nService.t('scheduledTasksFormWorkingDirectory')}</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={workingDirectory}
              onChange={(e) => setWorkingDirectory(e.target.value)}
              className={inputClass + ' flex-1'}
              placeholder={defaultWorkingDirectory || i18nService.t('scheduledTasksFormWorkingDirectoryPlaceholder')}
            />
            <button
              type="button"
              onClick={handleBrowseDirectory}
              className="px-3 py-2 text-sm rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors shrink-0"
            >
              {i18nService.t('browse')}
            </button>
          </div>
          {errors.workingDirectory && <p className="text-danger text-xs mt-1">{errors.workingDirectory}</p>}
        </div>

        {/* Execution Mode */}
        <div>
          <label className={labelClass}>{i18nService.t('scheduledTasksFormExecutionMode')}</label>
          <div className="flex items-center gap-3">
            {executionModes.map((mode) => (
              <label key={mode} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="executionMode"
                  value={mode}
                  checked={executionMode === mode}
                  onChange={() => setExecutionMode(mode)}
                  className="accent-accent"
                />
                <span className="text-sm text-content">
                  {i18nService.t(`scheduledTasksFormExecutionMode${mode.charAt(0).toUpperCase() + mode.slice(1)}`)}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Expires At */}
        <div>
          <label className={labelClass}>
            {i18nService.t('scheduledTasksFormExpiresAt')}
            <span className="text-xs font-normal text-content-secondary ml-1">
              {i18nService.t('scheduledTasksFormOptional')}
            </span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className={inputClass + ' flex-1'}
              min={new Date().toISOString().slice(0, 10)}
            />
            {expiresAt && (
              <button
                type="button"
                onClick={() => setExpiresAt('')}
                className="px-3 py-2 text-sm rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors shrink-0"
              >
                {i18nService.t('scheduledTasksFormExpiresAtClear')}
              </button>
            )}
          </div>
        </div>

        {/* Notification */}
        <div>
          <label className={labelClass}>
            {i18nService.t('scheduledTasksFormNotify')}
            <span className="text-xs font-normal text-content-secondary ml-1">
              {i18nService.t('scheduledTasksFormOptional')}
            </span>
          </label>
          <div className="relative" ref={notifyDropdownRef}>
            <button
              type="button"
              onClick={() => setNotifyDropdownOpen(!notifyDropdownOpen)}
              className={inputClass + ' flex items-center justify-between cursor-pointer text-left'}
            >
              <span className={notifyPlatforms.length === 0 ? 'text-content-secondary' : ''}>
                {notifyPlatforms.length === 0
                  ? i18nService.t('scheduledTasksFormNotifyNone')
                  : notifyPlatforms.map((p) =>
                      i18nService.t(`scheduledTasksFormNotify${p.charAt(0).toUpperCase() + p.slice(1)}`)
                    ).join(', ')}
              </span>
              <svg className={`w-4 h-4 ml-2 transition-transform ${notifyDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {notifyDropdownOpen && (
              <div className="absolute z-10 mt-1 w-full rounded-lg border border-border bg-surface-elevated shadow-popover py-1">
                {NOTIFY_PLATFORMS.map((platform) => {
                  const checked = notifyPlatforms.includes(platform);
                  return (
                    <label
                      key={platform}
                      className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-surface-hover transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setNotifyPlatforms(
                            checked
                              ? notifyPlatforms.filter((p) => p !== platform)
                              : [...notifyPlatforms, platform]
                          );
                        }}
                        className="accent-accent rounded"
                      />
                      <span className="text-sm text-content">
                        {i18nService.t(`scheduledTasksFormNotify${platform.charAt(0).toUpperCase() + platform.slice(1)}`)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {notifyPlatforms.length > 0 && (
            <p className="mt-1.5 text-xs text-content-tertiary">
              {i18nService.t('scheduledTasksFormNotifyHint')}
            </p>
          )}

          {/* Notification Content Type */}
          {notifyPlatforms.length > 0 && (
            <div className="mt-3">
              <label className="block text-sm font-medium text-content mb-2">
                {i18nService.t('scheduledTasksFormNotifyContentType')}
              </label>
              <div className="space-y-2">
                {(['status', 'result', 'custom'] as NotifyContentType[]).map((type) => (
                  <label key={type} className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="notifyContentType"
                      value={type}
                      checked={notifyContentType === type}
                      onChange={() => setNotifyContentType(type)}
                      className="accent-accent mt-0.5"
                    />
                    <div>
                      <span className="text-sm text-content">
                        {i18nService.t(`scheduledTasksFormNotifyContent${type.charAt(0).toUpperCase() + type.slice(1)}`)}
                      </span>
                      <span className="text-xs text-content-secondary ml-1">
                        {i18nService.t(`scheduledTasksFormNotifyContent${type.charAt(0).toUpperCase() + type.slice(1)}Hint`)}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
              {notifyContentType === 'custom' && (
                <textarea
                  value={notifyCustomText}
                  onChange={(e) => setNotifyCustomText(e.target.value)}
                  placeholder={i18nService.t('scheduledTasksFormNotifyCustomTextPlaceholder')}
                  className={inputClass + ' mt-2 min-h-[80px] resize-y'}
                  rows={3}
                />
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2 text-sm rounded-lg border border-border text-content-secondary hover:bg-surface-hover transition-colors"
          >
            {i18nService.t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            {submitting
              ? i18nService.t('saving')
              : isEdit
                ? i18nService.t('scheduledTasksFormUpdate')
                : i18nService.t('scheduledTasksFormCreate')}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};

export default TaskForm;

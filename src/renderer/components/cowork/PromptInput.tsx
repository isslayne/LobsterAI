import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { i18nService } from '../../services/i18n';
import { skillService } from '../../services/skill';
import { RootState } from '../../store';
import { setDraftPrompt } from '../../store/slices/coworkSlice';
import { setSkills } from '../../store/slices/skillSlice';
import { setSelectedModel } from '../../store/slices/modelSlice';
import type { Skill } from '../../types/skill';
import { getCompactFolderName } from '../../utils/path';

type CoworkAttachment = { path: string; name: string };

const getFileNameFromPath = (p: string): string => {
  const parts = p.split(/[/\\]/);
  return parts[parts.length - 1] || p;
};

const getSkillDirectoryFromPath = (skillPath: string): string => {
  const normalized = skillPath.trim().replace(/\\/g, '/');
  return normalized.replace(/\/SKILL\.md$/i, '') || normalized;
};

const buildInlinedSkillPrompt = (skill: Skill): string => {
  const skillDirectory = getSkillDirectoryFromPath(skill.skillPath);
  return [
    `## Skill: ${skill.name}`,
    '<skill_context>',
    `  <location>${skill.skillPath}</location>`,
    `  <directory>${skillDirectory}</directory>`,
    '  <path_rules>',
    '    Resolve relative file references from this skill against <directory>.',
    '    Do not assume skills are under the current workspace directory.',
    '  </path_rules>',
    '</skill_context>',
    '',
    skill.prompt,
  ].join('\n');
};

export interface PromptInputRef {
  setValue: (value: string) => void;
  focus: () => void;
}

export interface PromptInputProps {
  onSubmit: (prompt: string, skillPrompt?: string) => void;
  onStop?: () => void;
  isStreaming?: boolean;
  placeholder?: string;
  disabled?: boolean;
  size?: 'normal' | 'large';
  workingDirectory?: string;
  onWorkingDirectoryChange?: (dir: string) => void;
  showFolderSelector?: boolean;
  showModelSelector?: boolean;
  onManageSkills?: () => void;
}

const INPUT_FILE_LABEL = '输入文件';

const PromptInput = React.forwardRef<PromptInputRef, PromptInputProps>((props, ref) => {
  const {
    onSubmit, onStop, isStreaming = false, placeholder = 'Enter your task...',
    disabled = false, size = 'normal', workingDirectory = '',
    onWorkingDirectoryChange, showFolderSelector = false, onManageSkills,
  } = props;

  const dispatch = useDispatch();
  const draftPrompt = useSelector((state: RootState) => state.cowork.draftPrompt);
  const [value, setValue] = useState(draftPrompt);
  const [attachments, setAttachments] = useState<CoworkAttachment[]>([]);
  const [showFolderRequiredWarning, setShowFolderRequiredWarning] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [showSkillPopover, setShowSkillPopover] = useState(false);
  const [isSkillPopoverClosing, setIsSkillPopoverClosing] = useState(false);
  const skillCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [skillSearch, setSkillSearch] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const skillPopoverRef = useRef<HTMLDivElement>(null);
  const skillButtonRef = useRef<HTMLButtonElement>(null);
  const dragDepthRef = useRef(0);

  const activeSkillIds = useSelector((state: RootState) => state.skill.activeSkillIds);
  const skills = useSelector((state: RootState) => state.skill.skills);
  const selectedModel = useSelector((state: RootState) => state.model.selectedModel);
  const attachmentPath = useSelector((state: RootState) => state.cowork.config.attachmentPath || '');
  const availableModels = useSelector((state: RootState) => state.model.availableModels);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [isModelDropdownExiting, setIsModelDropdownExiting] = useState(false);
  const [dropdownAbove, setDropdownAbove] = useState(false);
  const modelBtnRef = useRef<HTMLDivElement>(null);
  const modelHideTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const showModelMenu = () => {
    clearTimeout(modelHideTimerRef.current);
    setIsModelDropdownExiting(false);
    if (modelBtnRef.current) {
      const rect = modelBtnRef.current.getBoundingClientRect();
      setDropdownAbove(window.innerHeight - rect.bottom < 260);
    }
    setShowModelDropdown(true);
  };
  const scheduleHideModel = () => { modelHideTimerRef.current = setTimeout(() => setIsModelDropdownExiting(true), 150); };

  const isLarge = size === 'large';
  const minHeight = isLarge ? 60 : 24;
  const maxHeight = isLarge ? 200 : 200;

  React.useImperativeHandle(ref, () => ({
    setValue: (newValue: string) => {
      setValue(newValue);
      requestAnimationFrame(() => {
        const ta = textareaRef.current;
        if (ta) { ta.style.height = 'auto'; ta.style.height = `${Math.min(Math.max(ta.scrollHeight, minHeight), maxHeight)}px`; }
      });
    },
    focus: () => textareaRef.current?.focus(),
  }));

  useEffect(() => () => clearTimeout(modelHideTimerRef.current), []);

  useEffect(() => {
    const loadSkills = async () => { dispatch(setSkills(await skillService.loadSkills())); };
    loadSkills();
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = skillService.onSkillsChanged(async () => { dispatch(setSkills(await skillService.loadSkills())); });
    return unsubscribe;
  }, [dispatch]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) { ta.style.height = 'auto'; ta.style.height = `${Math.min(Math.max(ta.scrollHeight, minHeight), maxHeight)}px`; }
  }, [value, minHeight, maxHeight]);

  useEffect(() => {
    const handleFocusInput = (event: Event) => {
      const detail = (event as CustomEvent<{ clear?: boolean }>).detail;
      if (detail?.clear ?? true) { setValue(''); setAttachments([]); }
      requestAnimationFrame(() => textareaRef.current?.focus());
    };
    window.addEventListener('cowork:focus-input', handleFocusInput);
    return () => window.removeEventListener('cowork:focus-input', handleFocusInput);
  }, []);

  useEffect(() => { if (workingDirectory?.trim()) setShowFolderRequiredWarning(false); }, [workingDirectory]);
  useEffect(() => { if (value !== draftPrompt) dispatch(setDraftPrompt(value)); }, [value, draftPrompt, dispatch]);

  const addAttachment = useCallback((path: string) => {
    if (!path) return;
    setAttachments((prev) => prev.some((a) => a.path === path) ? prev : [...prev, { path, name: getFileNameFromPath(path) }]);
  }, []);

  const fileToBase64 = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        if (typeof result !== 'string') { reject(new Error('Failed to read file')); return; }
        const commaIndex = result.indexOf(',');
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
      };
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }, []);

  const getNativeFilePath = useCallback((file: File): string | null => {
    const maybePath = (file as File & { path?: string }).path;
    return typeof maybePath === 'string' && maybePath.trim() ? maybePath : null;
  }, []);

  const saveInlineFile = useCallback(async (file: File): Promise<string | null> => {
    try {
      const dataBase64 = await fileToBase64(file);
      if (!dataBase64) return null;
      const result = await window.electron.dialog.saveInlineFile({
        dataBase64, fileName: file.name, mimeType: file.type, cwd: workingDirectory,
        attachmentPath: attachmentPath || undefined,
      });
      return result.success && result.path ? result.path : null;
    } catch (error) { console.error('Failed to save inline file:', error); return null; }
  }, [fileToBase64, workingDirectory, attachmentPath]);

  const handleIncomingFiles = useCallback(async (fileList: FileList | File[]) => {
    if (disabled || isStreaming) return;
    const files = Array.from(fileList ?? []);
    for (const file of files) {
      const nativePath = getNativeFilePath(file);
      if (nativePath && !attachmentPath) { addAttachment(nativePath); continue; }
      const stagedPath = await saveInlineFile(file);
      if (stagedPath) addAttachment(stagedPath);
      else if (nativePath) addAttachment(nativePath);
    }
  }, [addAttachment, attachmentPath, disabled, getNativeFilePath, isStreaming, saveInlineFile]);

  const handleAddFile = useCallback(async () => {
    try {
      const result = await window.electron.dialog.selectFile({ title: i18nService.t('coworkAddFile') });
      if (!result.success || !result.path) return;
      if (attachmentPath) {
        const fileName = result.path.split(/[/\\]/).pop() || 'attachment';
        const copied = await window.electron.dialog.saveInlineFile({
          sourceFilePath: result.path, fileName, cwd: workingDirectory, attachmentPath,
        });
        addAttachment(copied.success && copied.path ? copied.path : result.path);
      } else {
        addAttachment(result.path);
      }
    } catch (error) { console.error('Failed to select file:', error); }
  }, [addAttachment, attachmentPath, workingDirectory]);

  const handleSubmit = useCallback(() => {
    if (showFolderSelector && !workingDirectory?.trim()) { setShowFolderRequiredWarning(true); return; }
    const trimmedValue = value.trim();
    if ((!trimmedValue && attachments.length === 0) || isStreaming || disabled) return;
    setShowFolderRequiredWarning(false);

    const activeSkills = activeSkillIds.map(id => skills.find(s => s.id === id)).filter((s): s is Skill => s !== undefined);
    const skillPrompt = activeSkills.length > 0 ? activeSkills.map(buildInlinedSkillPrompt).join('\n\n') : undefined;

    const attachmentLines = attachments.map((a) => `${INPUT_FILE_LABEL}: ${a.path}`).join('\n');
    const finalPrompt = trimmedValue ? (attachmentLines ? `${trimmedValue}\n\n${attachmentLines}` : trimmedValue) : attachmentLines;

    onSubmit(finalPrompt, skillPrompt);
    setValue('');
    dispatch(setDraftPrompt(''));
    setAttachments([]);
  }, [value, isStreaming, disabled, onSubmit, activeSkillIds, skills, attachments, showFolderSelector, workingDirectory, dispatch]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const isComposing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
    if (event.key === 'Enter' && !event.shiftKey && !isComposing && !isStreaming && !disabled) {
      event.preventDefault();
      handleSubmit();
    }
  };

  const hasFileTransfer = (dt: DataTransfer | null): boolean => {
    if (!dt) return false;
    return dt.files.length > 0 || Array.from(dt.types).includes('Files');
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasFileTransfer(e.dataTransfer)) return;
    e.preventDefault(); e.stopPropagation();
    dragDepthRef.current += 1;
    if (!disabled && !isStreaming) setIsDraggingFiles(true);
  };
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasFileTransfer(e.dataTransfer)) return;
    e.preventDefault(); e.stopPropagation();
    e.dataTransfer.dropEffect = disabled || isStreaming ? 'none' : 'copy';
  };
  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasFileTransfer(e.dataTransfer)) return;
    e.preventDefault(); e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDraggingFiles(false);
  };
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!hasFileTransfer(e.dataTransfer)) return;
    e.preventDefault(); e.stopPropagation();
    dragDepthRef.current = 0; setIsDraggingFiles(false);
    if (disabled || isStreaming) return;
    void handleIncomingFiles(e.dataTransfer.files);
  };
  const handlePaste = useCallback((event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (disabled || isStreaming) return;
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length === 0) return;
    event.preventDefault();
    void handleIncomingFiles(files);
  }, [disabled, handleIncomingFiles, isStreaming]);

  const handleSelectFolder = useCallback(async () => {
    try {
      const result = await window.electron.dialog.selectDirectory();
      if (result.success && result.path && onWorkingDirectoryChange) {
        onWorkingDirectoryChange(result.path);
      }
    } catch (error) { console.error('Failed to select directory:', error); }
  }, [onWorkingDirectoryChange]);

  const closeSkillPopover = () => {
    if (skillCloseTimerRef.current) clearTimeout(skillCloseTimerRef.current);
    setIsSkillPopoverClosing(true);
  };

  useEffect(() => {
    return () => { if (skillCloseTimerRef.current) clearTimeout(skillCloseTimerRef.current); };
  }, []);

  useEffect(() => {
    if (!showSkillPopover) return;
    const handleEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSkillPopover(); };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [showSkillPopover]);

  const filteredSkills = skills.filter(s => s.enabled && (!skillSearch.trim() || s.name.toLowerCase().includes(skillSearch.trim().toLowerCase())));

  const handleToggleSkill = (skillId: string) => {
    dispatch({ type: 'skill/toggleActiveSkill', payload: skillId });
  };

  const canSubmit = !disabled && (!!value.trim() || attachments.length > 0);

  return (
    <div className="relative">
      {/* Attachment badges */}
      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {attachments.map((a) => (
            <div key={a.path} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-content max-w-full" title={a.path}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
              <span className="truncate max-w-[180px]">{a.name}</span>
              <button type="button" onClick={() => setAttachments((prev) => prev.filter((x) => x.path !== a.path))} className="ml-0.5 rounded-full p-0.5 hover:bg-surface-hover">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className={`relative rounded-2xl border bg-surface shadow-card focus-within:shadow-elevated focus-within:ring-1 focus-within:ring-accent-border focus-within:border-accent-border ${isDraggingFiles ? 'ring-2 ring-accent/50 border-accent/60' : 'border-border'}`}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDraggingFiles && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-[inherit] bg-accent/10 text-xs font-medium text-accent">
            {i18nService.t('coworkDropFileHint')}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholder}
          disabled={disabled}
          rows={isLarge ? 2 : 1}
          className={`w-full resize-none bg-transparent px-4 text-content placeholder-content-tertiary focus:outline-none ${isLarge ? 'pt-[14px] pb-[10px] text-sm leading-6' : 'py-3 text-sm leading-relaxed'}`}
          style={{ minHeight: `${minHeight}px`, maxHeight: `${maxHeight}px` }}
        />

        {/* Selected Skills chips */}
        {activeSkillIds.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap px-4 pb-2">
            {activeSkillIds.map(id => {
              const skill = skills.find(s => s.id === id);
              if (!skill) return null;
              return (
                <div
                  key={id}
                  className="inline-flex items-center gap-1 h-6 pl-2 pr-[5px] rounded-[5px] border border-[rgba(124,110,246,0.19)] bg-[rgba(124,110,246,0.06)] hover:bg-[rgba(124,110,246,0.13)] hover:border-[rgba(124,110,246,0.3)] transition-colors cursor-default"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-accent-light">
                    <path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.315 8.685a.98.98 0 0 1 .836-.276c.47.07.802.48.968.925a2.501 2.501 0 1 0 3.214-3.214c-.446-.166-.855-.497-.925-.968a.979.979 0 0 1 .276-.837l1.61-1.61A2.404 2.404 0 0 1 12 2c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.969a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" />
                  </svg>
                  <span className="text-[10px] font-medium" style={{ color: '#C4BFFA' }}>{skill.name}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleSkill(id)}
                    className="w-4 h-4 flex items-center justify-center rounded text-content-secondary hover:bg-surface-hover"
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom toolbar — matches design: left(attach+skill+folder) right(model+send) */}
        <div className="flex items-center justify-between px-4 pb-[10px] pt-1">
          <div className="flex items-center gap-1">
            <button type="button" onClick={handleAddFile} disabled={disabled || isStreaming} className="w-8 h-8 flex items-center justify-center rounded-lg text-content-tertiary hover:text-content-secondary hover:bg-surface-hover" title={i18nService.t('coworkAddFile')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
            </button>
            <div
              className="relative"
              onMouseEnter={() => { if (!showSkillPopover) { setShowSkillPopover(true); setSkillSearch(''); } }}
              onMouseLeave={closeSkillPopover}
            >
              <button ref={skillButtonRef} type="button" onClick={() => setShowSkillPopover(prev => { if (!prev) setSkillSearch(''); return !prev; })} className={`flex items-center gap-1 h-7 px-2 rounded-md text-[11px] text-content-secondary hover:bg-surface-hover ${showSkillPopover ? 'bg-surface-hover' : 'bg-surface'}`}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-content-tertiary"><path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.315 8.685a.98.98 0 0 1 .836-.276c.47.07.802.48.968.925a2.501 2.501 0 1 0 3.214-3.214c-.446-.166-.855-.497-.925-.968a.979.979 0 0 1 .276-.837l1.61-1.61A2.404 2.404 0 0 1 12 2c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.969a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" /></svg>
                {i18nService.t('skills') || '技能'}
              </button>
              {(showSkillPopover || isSkillPopoverClosing) && (
                <div className="absolute bottom-full left-0 z-50 pb-2">
                <div
                  ref={skillPopoverRef}
                  className={`w-[220px] rounded-xl border border-border-elevated bg-surface-elevated shadow-popover ${isSkillPopoverClosing ? 'animate-popover-out' : 'animate-popover-in'}`}
                  style={{ boxShadow: '0 -4px 20px rgba(0,0,0,0.5)' }}
                  onAnimationEnd={() => {
                    if (isSkillPopoverClosing) {
                      setShowSkillPopover(false);
                      setIsSkillPopoverClosing(false);
                    }
                  }}
                >
                  <div className="p-1.5">
                    <div className="px-2.5 h-[30px] flex items-center">
                      <span className="text-[11px] font-semibold text-content-tertiary">{i18nService.t('skillList') || '技能列表'}</span>
                    </div>
                    <div className="flex items-center gap-2 h-8 px-2.5 rounded-md bg-surface-inset border border-border mb-1">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-content-tertiary shrink-0"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                      <input
                        value={skillSearch}
                        onChange={(e) => setSkillSearch(e.target.value)}
                        placeholder={i18nService.t('searchSkills') || '搜索技能...'}
                        className="flex-1 bg-transparent text-xs text-content placeholder-content-tertiary focus:outline-none"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-[240px] overflow-y-auto space-y-0.5">
                      {filteredSkills.map((skill) => {
                        const isActive = activeSkillIds.includes(skill.id);
                        return (
                          <button
                            key={skill.id}
                            type="button"
                            onClick={() => handleToggleSkill(skill.id)}
                            className={`w-full flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] ${isActive ? 'bg-accent-bg text-content' : 'text-content hover:bg-surface-hover'}`}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={isActive ? 'text-accent-light' : 'text-content-secondary'}>
                              <path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.315 8.685a.98.98 0 0 1 .836-.276c.47.07.802.48.968.925a2.501 2.501 0 1 0 3.214-3.214c-.446-.166-.855-.497-.925-.968a.979.979 0 0 1 .276-.837l1.61-1.61A2.404 2.404 0 0 1 12 2c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.969a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" />
                            </svg>
                            <span className="truncate">{skill.name}</span>
                          </button>
                        );
                      })}
                      {filteredSkills.length === 0 && (
                        <div className="py-4 text-center text-xs text-content-tertiary">{i18nService.t('noSkills') || '暂无技能'}</div>
                      )}
                    </div>
                    <div className="h-px bg-border-elevated my-1" />
                    {onManageSkills && (
                      <button type="button" onClick={() => { setShowSkillPopover(false); onManageSkills(); }} className="w-full flex items-center gap-2 h-[34px] px-2.5 rounded-md text-[13px] text-content-secondary hover:bg-surface-hover">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-content-secondary"><circle cx="12" cy="12" r="3" /><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /></svg>
                        <span className="flex-1 text-left">{i18nService.t('manageSkills') || '管理技能'}</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-content-tertiary"><polyline points="9 18 15 12 9 6" /></svg>
                      </button>
                    )}
                  </div>
                </div>
                </div>
              )}
            </div>
            {showFolderSelector && (
              <button type="button" onClick={handleSelectFolder} className="flex items-center gap-1 h-7 px-2 rounded-md bg-surface text-[11px] text-content-secondary hover:bg-surface-hover">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-content-tertiary"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" /></svg>
                <span className="max-w-[150px] truncate">{workingDirectory ? getCompactFolderName(workingDirectory, 20) : i18nService.t('noFolderSelected')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {selectedModel && (
              <div ref={modelBtnRef} className="relative" onMouseEnter={showModelMenu} onMouseLeave={scheduleHideModel}>
                <button type="button" className="flex items-center gap-1 h-7 px-2 rounded-md bg-surface text-[11px] text-content-secondary hover:bg-surface-hover">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-accent">
                    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
                  </svg>
                  <span className="max-w-[100px] truncate font-medium">{selectedModel.name}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-content-tertiary shrink-0"
                    style={{ transform: showModelDropdown ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 200ms ease' }}>
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {showModelDropdown && (
                  <div className={`absolute right-0 z-50 ${dropdownAbove ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`} onMouseEnter={showModelMenu} onMouseLeave={scheduleHideModel}>
                    <div
                      className={`w-60 rounded-xl bg-surface-elevated border border-border-elevated shadow-popover py-2 px-1.5 ${isModelDropdownExiting ? 'animate-popover-out' : 'animate-popover-in'}`}
                      onAnimationEnd={() => {
                        if (isModelDropdownExiting) {
                          setShowModelDropdown(false);
                          setIsModelDropdownExiting(false);
                        }
                      }}
                    >
                      <div className="h-[30px] flex items-center px-2.5">
                        <span className="text-[11px] font-semibold text-content-tertiary">{i18nService.t('selectModel') || '选择模型'}</span>
                      </div>
                      {availableModels.map((model) => {
                        const isSelected = model.id === selectedModel.id;
                        return (
                          <button key={model.id} type="button"
                            onClick={() => { dispatch(setSelectedModel(model)); setShowModelDropdown(false); }}
                            className={`w-full flex items-center gap-2.5 rounded-md h-10 px-3 ${isSelected ? 'bg-accent-bg' : 'hover:bg-surface-hover'}`}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${isSelected ? 'text-accent-light' : 'text-content-tertiary'}`}>
                              <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
                            </svg>
                            <div className="flex-1 text-left min-w-0">
                              <div className="text-[13px] font-medium text-content truncate">{model.name}</div>
                              {model.provider && <div className="text-[10px] text-content-tertiary">{model.provider}</div>}
                            </div>
                            {isSelected && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-light shrink-0">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
            {isStreaming ? (
              <button type="button" onClick={onStop} className="w-8 h-8 flex items-center justify-center rounded-lg bg-danger hover:bg-danger/90 text-white active:scale-95" aria-label="Stop">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1" /></svg>
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} disabled={!canSubmit} className="w-8 h-8 flex items-center justify-center rounded-lg bg-accent-bg-hover hover:bg-accent-bg-strong active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed" aria-label="Send">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-accent-light"><line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" /></svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {showFolderRequiredWarning && (
        <div className="mt-2 text-xs text-danger">{i18nService.t('coworkSelectFolderFirst')}</div>
      )}
    </div>
  );
});

PromptInput.displayName = 'PromptInput';

export default PromptInput;

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { i18nService } from '../../services/i18n';
import { skillService } from '../../services/skill';
import { RootState } from '../../store';
import { setDraftPrompt } from '../../store/slices/coworkSlice';
import { setSkills } from '../../store/slices/skillSlice';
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dragDepthRef = useRef(0);

  const activeSkillIds = useSelector((state: RootState) => state.skill.activeSkillIds);
  const skills = useSelector((state: RootState) => state.skill.skills);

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
      const result = await window.electron.dialog.saveInlineFile({ dataBase64, fileName: file.name, mimeType: file.type, cwd: workingDirectory });
      return result.success && result.path ? result.path : null;
    } catch (error) { console.error('Failed to save inline file:', error); return null; }
  }, [fileToBase64, workingDirectory]);

  const handleIncomingFiles = useCallback(async (fileList: FileList | File[]) => {
    if (disabled || isStreaming) return;
    const files = Array.from(fileList ?? []);
    for (const file of files) {
      const nativePath = getNativeFilePath(file);
      if (nativePath) { addAttachment(nativePath); continue; }
      const stagedPath = await saveInlineFile(file);
      if (stagedPath) addAttachment(stagedPath);
    }
  }, [addAttachment, disabled, getNativeFilePath, isStreaming, saveInlineFile]);

  const handleAddFile = useCallback(async () => {
    try {
      const result = await window.electron.dialog.selectFile({ title: i18nService.t('coworkAddFile') });
      if (result.success && result.path) addAttachment(result.path);
    } catch (error) { console.error('Failed to select file:', error); }
  }, [addAttachment]);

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

  const canSubmit = !disabled && (!!value.trim() || attachments.length > 0);
  void onManageSkills; // Phase 5 skills popover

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
        className={`relative rounded-2xl border bg-surface shadow-card focus-within:shadow-elevated focus-within:ring-1 focus-within:ring-accent/40 focus-within:border-accent ${isDraggingFiles ? 'ring-2 ring-accent/50 border-accent/60' : 'border-border'}`}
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
          className={`w-full resize-none bg-transparent px-4 text-content placeholder-content-tertiary focus:outline-none ${isLarge ? 'pt-3 pb-2 text-[15px] leading-6' : 'py-3 text-sm leading-relaxed'}`}
          style={{ minHeight: `${minHeight}px`, maxHeight: `${maxHeight}px` }}
        />

        {/* Bottom toolbar */}
        <div className="flex items-center justify-between px-4 pb-2 pt-1">
          <div className="flex items-center gap-1.5">
            {showFolderSelector && (
              <button type="button" onClick={handleSelectFolder} className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-content-tertiary hover:text-content-secondary hover:bg-surface-hover text-xs">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z" /></svg>
                <span className="max-w-[150px] truncate">{workingDirectory ? getCompactFolderName(workingDirectory, 30) : i18nService.t('noFolderSelected')}</span>
              </button>
            )}
            <button type="button" onClick={handleAddFile} disabled={disabled || isStreaming} className="p-1.5 rounded-lg text-content-tertiary hover:text-content-secondary hover:bg-surface-hover" title={i18nService.t('coworkAddFile')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isStreaming ? (
              <button type="button" onClick={onStop} className="p-2 rounded-xl bg-danger hover:bg-danger/90 text-white shadow-subtle active:scale-95" aria-label="Stop">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="1" /></svg>
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} disabled={!canSubmit} className="p-2 rounded-xl bg-accent hover:bg-accent-hover text-white shadow-subtle active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed" aria-label="Send">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" /></svg>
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

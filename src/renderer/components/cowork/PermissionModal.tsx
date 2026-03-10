import React, { useEffect, useMemo, useState } from 'react';
import type { CoworkPermissionRequest, CoworkPermissionResult } from '../../types/cowork';
import { i18nService } from '../../services/i18n';

export interface PermissionModalProps {
  permission: CoworkPermissionRequest;
  onRespond: (result: CoworkPermissionResult) => void;
}

type QuestionOption = { label: string; description?: string };
type QuestionItem = { question: string; header?: string; options: QuestionOption[]; multiSelect?: boolean };

const PermissionModal: React.FC<PermissionModalProps> = ({ permission, onRespond }) => {
  const toolInput = permission.toolInput ?? {};

  const questions = useMemo<QuestionItem[]>(() => {
    if (permission.toolName !== 'AskUserQuestion') return [];
    if (!toolInput || typeof toolInput !== 'object') return [];
    const rawQuestions = (toolInput as Record<string, unknown>).questions;
    if (!Array.isArray(rawQuestions)) return [];
    return rawQuestions.map((q) => {
      if (!q || typeof q !== 'object') return null;
      const r = q as Record<string, unknown>;
      const options = Array.isArray(r.options)
        ? r.options.map((o) => {
            if (!o || typeof o !== 'object') return null;
            const or = o as Record<string, unknown>;
            if (typeof or.label !== 'string') return null;
            return { label: or.label, description: typeof or.description === 'string' ? or.description : undefined } as QuestionOption;
          }).filter(Boolean) as QuestionOption[]
        : [];
      if (typeof r.question !== 'string' || options.length === 0) return null;
      return { question: r.question, header: typeof r.header === 'string' ? r.header : undefined, options, multiSelect: Boolean(r.multiSelect) } as QuestionItem;
    }).filter(Boolean) as QuestionItem[];
  }, [permission.toolName, toolInput]);

  const isQuestionTool = questions.length > 0;
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isQuestionTool) { setAnswers({}); return; }
    const rawAnswers = (toolInput as Record<string, unknown>).answers;
    if (rawAnswers && typeof rawAnswers === 'object') {
      const initial: Record<string, string> = {};
      Object.entries(rawAnswers as Record<string, unknown>).forEach(([k, v]) => { if (typeof v === 'string') initial[k] = v; });
      setAnswers(initial);
    } else { setAnswers({}); }
  }, [isQuestionTool, permission.requestId, toolInput]);

  const isDangerousBash = (() => {
    if (permission.toolName !== 'Bash') return false;
    const cmd = String((permission.toolInput as Record<string, unknown>)?.command ?? '');
    return [/\brm\s+-rf?\b/i, /\bsudo\b/i, /\bdd\b/i, /\bmkfs\b/i].some(p => p.test(cmd));
  })();

  const getSelectedValues = (q: QuestionItem): string[] => {
    const raw = answers[q.question] ?? '';
    if (!raw) return [];
    return q.multiSelect ? raw.split('|||').map(v => v.trim()).filter(Boolean) : [raw];
  };

  const handleSelectOption = (q: QuestionItem, label: string) => {
    setAnswers((prev) => {
      if (!q.multiSelect) return { ...prev, [q.question]: label };
      const current = new Set(((prev[q.question] ?? '').split('|||')).map(v => v.trim()).filter(Boolean));
      if (current.has(label)) { current.delete(label); } else { current.add(label); }
      return { ...prev, [q.question]: Array.from(current).join('|||') };
    });
  };

  const isComplete = isQuestionTool ? questions.every(q => (answers[q.question] ?? '').trim()) : true;

  const handleApprove = () => {
    if (isQuestionTool) {
      if (!isComplete) return;
      onRespond({ behavior: 'allow', updatedInput: { ...(toolInput as Record<string, unknown>), answers } });
      return;
    }
    onRespond({ behavior: 'allow', updatedInput: toolInput as Record<string, unknown> });
  };

  const handleDeny = () => { onRespond({ behavior: 'deny', message: 'Permission denied' }); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg mx-4 bg-surface rounded-2xl shadow-modal overflow-hidden animate-modal-in">
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
          <div className="p-2 rounded-full bg-warning/10">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-warning">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-content">{i18nService.t('coworkPermissionRequired')}</h2>
            <p className="text-sm text-content-secondary">{i18nService.t('coworkPermissionDescription')}</p>
          </div>
          <button onClick={handleDeny} className="p-2 rounded-lg hover:bg-surface-hover text-content-secondary" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {isQuestionTool ? (
            questions.map((q) => {
              const selected = getSelectedValues(q);
              return (
                <div key={q.question} className="rounded-xl border border-border p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    {q.header && <span className="text-[11px] uppercase tracking-wide px-2 py-1 rounded-full bg-surface-hover text-content-secondary">{q.header}</span>}
                    <div className="text-sm font-medium text-content">{q.question}</div>
                  </div>
                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      const isSel = selected.includes(opt.label);
                      return (
                        <button key={opt.label} type="button" onClick={() => handleSelectOption(q, opt.label)}
                          className={`w-full text-left rounded-lg border px-3 py-2 ${isSel ? 'border-accent bg-accent-bg text-content' : 'border-border text-content-secondary hover:bg-surface-hover'}`}>
                          <div className="text-sm font-medium">{opt.label}</div>
                          {opt.description && <div className="text-xs mt-1 opacity-80">{opt.description}</div>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-content-secondary uppercase tracking-wider mb-1">{i18nService.t('coworkToolName')}</label>
                <div className="px-3 py-2 rounded-lg bg-base"><code className="text-sm text-content">{permission.toolName}</code></div>
              </div>
              <div>
                <label className="block text-xs font-medium text-content-secondary uppercase tracking-wider mb-1">{i18nService.t('coworkToolInput')}</label>
                <div className="px-3 py-2 rounded-lg bg-base max-h-48 overflow-y-auto">
                  <pre className="text-xs text-content whitespace-pre-wrap break-words font-mono">{JSON.stringify(permission.toolInput, null, 2)}</pre>
                </div>
              </div>
              {isDangerousBash && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-danger/10 border border-danger/30">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-danger shrink-0 mt-0.5">
                    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  <p className="text-sm text-danger">{i18nService.t('coworkDangerousOperation')}</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border">
          <button onClick={handleDeny} className="px-4 py-2 text-sm font-medium rounded-lg text-content-secondary hover:bg-surface-hover">
            {isQuestionTool ? i18nService.t('coworkDenyRequest') : i18nService.t('coworkDeny')}
          </button>
          <button onClick={handleApprove} disabled={!isComplete} className="px-4 py-2 text-sm font-medium rounded-lg bg-accent hover:bg-accent-hover text-white disabled:opacity-50 disabled:cursor-not-allowed">
            {isQuestionTool ? i18nService.t('coworkConfirmSelection') : i18nService.t('coworkApprove')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PermissionModal;

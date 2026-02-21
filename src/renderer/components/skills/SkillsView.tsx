import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { i18nService } from '../../services/i18n';
import { skillService } from '../../services/skill';
import { setSkills } from '../../store/slices/skillSlice';
import { RootState } from '../../store';
import type { Skill } from '../../types/skill';

export interface SkillsViewProps {
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

const SkillsView: React.FC<SkillsViewProps> = ({ isSidebarCollapsed, onToggleSidebar, onNewChat, updateBadge }) => {
  const dispatch = useDispatch();
  const skills = useSelector((state: RootState) => state.skill.skills);
  const isMac = window.electron.platform === 'darwin';
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadSource, setDownloadSource] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState('');
  const [showGithubImport, setShowGithubImport] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const load = async () => { const s = await skillService.loadSkills(); if (active) dispatch(setSkills(s)); };
    load();
    const unsub = skillService.onSkillsChanged(async () => { const s = await skillService.loadSkills(); if (active) dispatch(setSkills(s)); });
    return () => { active = false; unsub(); };
  }, [dispatch]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(s => s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q));
  }, [skills, searchQuery]);

  const handleToggle = async (skill: Skill) => {
    await skillService.setSkillEnabled(skill.id, !skill.enabled);
  };

  const handleDelete = async (skill: Skill) => {
    if (!confirm(i18nService.t('confirmDeleteSkill') || `确认删除技能 "${skill.name}"?`)) return;
    await skillService.deleteSkill(skill.id);
  };

  const handleDownload = async () => {
    if (!downloadSource.trim() || isDownloading) return;
    setIsDownloading(true);
    setError('');
    try {
      await skillService.downloadSkill(downloadSource.trim());
      setDownloadSource('');
      setShowGithubImport(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Download failed');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleOpenFolder = async () => {
    try {
      const root = await skillService.getSkillsRoot();
      if (root) await window.electron.shell.openPath(root);
    } catch (e) { console.error(e); }
  };

  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Header */}
      <div className="draggable flex h-12 items-center justify-between px-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3 h-8">
          {isSidebarCollapsed && (
            <div className={`non-draggable flex items-center gap-1 ${isMac ? 'pl-[68px]' : ''}`}>
              <button type="button" onClick={onToggleSidebar} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>
              </button>
              <button type="button" onClick={onNewChat} className="h-8 w-8 flex items-center justify-center rounded-lg text-content-secondary hover:bg-surface-hover">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              </button>
              {updateBadge}
            </div>
          )}
          <h1 className="text-lg font-semibold text-content">{i18nService.t('skillsManagement')}</h1>
        </div>
        <div className="non-draggable flex items-center gap-2">
          <button type="button" onClick={handleOpenFolder} className="px-3 py-1.5 rounded-lg text-xs text-content-secondary border border-border hover:bg-surface-hover">
            {i18nService.t('openSkillsFolder') || '打开目录'}
          </button>
          <button type="button" onClick={() => setShowGithubImport(true)} className="px-3 py-1.5 rounded-lg text-xs text-white bg-accent hover:bg-accent-hover">
            + {i18nService.t('addSkill') || '添加技能'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
          {/* Search */}
          <div className="relative">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 -translate-y-1/2 text-content-tertiary">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={i18nService.t('searchSkills') || '搜索技能...'}
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-surface-inset text-sm text-content placeholder-content-tertiary focus:outline-none focus:ring-1 focus:ring-accent/40"
            />
          </div>

          {error && <div className="text-sm text-danger bg-danger/10 rounded-lg px-3 py-2">{error}</div>}

          {/* Skills grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filtered.map((skill) => (
              <div key={skill.id} className="rounded-xl border border-border bg-surface p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-accent shrink-0">
                      <path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.315 8.685a.98.98 0 0 1 .836-.276c.47.07.802.48.968.925a2.501 2.501 0 1 0 3.214-3.214c-.446-.166-.855-.497-.925-.968a.979.979 0 0 1 .276-.837l1.61-1.61A2.404 2.404 0 0 1 12 2c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.969a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" />
                    </svg>
                    <h3 className="text-sm font-medium text-content">{skill.name}</h3>
                  </div>
                  <button type="button" role="switch" aria-checked={skill.enabled} onClick={() => handleToggle(skill)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full ${skill.enabled ? 'bg-accent' : 'bg-content-tertiary/40'}`}>
                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${skill.enabled ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                {skill.description && <p className="text-xs text-content-secondary line-clamp-2">{skill.description}</p>}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-content-tertiary">{skill.id}</span>
                  <button type="button" onClick={() => handleDelete(skill)} className="text-danger/60 hover:text-danger">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-12 text-sm text-content-secondary">{i18nService.t('noSkills') || '暂无技能'}</div>
          )}
        </div>
      </div>

      {/* GitHub import modal */}
      {showGithubImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowGithubImport(false)}>
          <div className="w-full max-w-md mx-4 bg-surface rounded-2xl shadow-modal overflow-hidden animate-modal-in" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-base font-semibold text-content">{i18nService.t('importFromGithub') || '从 GitHub 导入技能'}</h3>
              <p className="text-xs text-content-secondary mt-1">{i18nService.t('importFromGithubDesc') || '输入 GitHub 仓库地址，自动下载并安装技能。'}</p>
            </div>
            <div className="px-6 py-4 space-y-3">
              <label className="block text-xs font-medium text-content-secondary mb-1">{i18nService.t('repoUrl') || '仓库地址'}</label>
              <input
                ref={inputRef}
                autoFocus
                value={downloadSource}
                onChange={(e) => setDownloadSource(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleDownload(); }}
                placeholder="https://github.com/username/repo.git"
                className="w-full rounded-lg border border-border bg-surface-inset text-sm text-content px-3 py-2 focus:outline-none focus:ring-1 focus:ring-accent/40"
              />
            </div>
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-border">
              <button type="button" onClick={() => setShowGithubImport(false)} className="px-4 py-2 text-sm rounded-lg border border-border text-content hover:bg-surface-hover">
                {i18nService.t('cancel')}
              </button>
              <button type="button" onClick={handleDownload} disabled={!downloadSource.trim() || isDownloading} className="px-4 py-2 text-sm rounded-lg bg-accent hover:bg-accent-hover text-white disabled:opacity-50">
                {isDownloading ? i18nService.t('downloading') || '下载中...' : i18nService.t('importSkill') || '导入技能'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SkillsView;

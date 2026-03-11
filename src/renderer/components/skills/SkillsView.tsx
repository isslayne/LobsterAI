import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { i18nService } from '../../services/i18n';
import { skillService } from '../../services/skill';
import { setSkills } from '../../store/slices/skillSlice';
import { RootState } from '../../store';
import type { Skill } from '../../types/skill';

export interface SkillsViewProps {
  isSidebarCollapsed?: boolean;
  isCollapsing?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

function formatSkillDate(skill: Skill): string {
  if (!skill.updatedAt) return '';
  const d = new Date(skill.updatedAt);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} 添加`;
}

const SkillsView: React.FC<SkillsViewProps> = ({ isSidebarCollapsed, isCollapsing, onToggleSidebar, onNewChat, updateBadge }) => {
  const dispatch = useDispatch();
  const skills = useSelector((state: RootState) => state.skill.skills);
  const isMac = window.electron.platform === 'darwin';
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadSource, setDownloadSource] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState('');

  // 下拉菜单：JS hover 状态（避免 CSS group-hover pointer-events 问题）
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [isDropdownClosing, setIsDropdownClosing] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const showMenu = () => {
    clearTimeout(hideTimerRef.current);
    setDropdownVisible(true);
    setIsDropdownClosing(false);
  };
  const scheduleHide = () => {
    hideTimerRef.current = setTimeout(() => setIsDropdownClosing(true), 150);
  };

  // GitHub import modal 动画状态
  const [githubImportVisible, setGithubImportVisible] = useState(false);
  const [githubImportExiting, setGithubImportExiting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // 技能卡片 hover tooltip
  const [tooltipSkill, setTooltipSkill] = useState<Skill | null>(null);
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipExiting, setTooltipExiting] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0, above: true });
  const tooltipExitTimerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(hideTimerRef.current), []);
  useEffect(() => () => clearTimeout(tooltipExitTimerRef.current), []);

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

  const openGithubImport = () => {
    setDropdownVisible(false);
    setGithubImportVisible(true);
    setGithubImportExiting(false);
    setDownloadSource('');
    setError('');
  };

  const closeGithubImport = () => {
    setGithubImportExiting(true);
  };

  // 通用技能源处理（参照旧版 handleAddSkillFromSource）
  const handleAddSkillFromSource = async (source: string) => {
    const trimmed = source.trim();
    if (!trimmed) return;
    setIsDownloading(true);
    setError('');
    const result = await skillService.downloadSkill(trimmed);
    setIsDownloading(false);
    if (!result.success) {
      setError(result.error || i18nService.t('skillDownloadFailed') || '导入失败');
      return;
    }
    if (result.skills) dispatch(setSkills(result.skills));
    setDownloadSource('');
    setDropdownVisible(false);
  };

  const handleToggle = async (skill: Skill) => {
    await skillService.setSkillEnabled(skill.id, !skill.enabled);
  };

  const handleCardMouseEnter = (skill: Skill, e: React.MouseEvent<HTMLDivElement>) => {
    clearTimeout(tooltipExitTimerRef.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const above = rect.top > 136;
    setTooltipPos({
      x: rect.left + rect.width / 2,
      y: above ? rect.top - 8 : rect.bottom + 8,
      above,
    });
    setTooltipSkill(skill);
    setTooltipVisible(true);
    setTooltipExiting(false);
  };

  const handleCardMouseLeave = () => {
    setTooltipExiting(true);
  };

  const handleDelete = async (skill: Skill) => {
    if (!confirm(i18nService.t('confirmDeleteSkill') || `确认删除技能 "${skill.name}"?`)) return;
    await skillService.deleteSkill(skill.id);
  };

  const handleUploadZip = async () => {
    const result = await window.electron.dialog.selectFile({
      title: i18nService.t('uploadSkillZip') || '选择 ZIP 文件',
      filters: [{ name: 'Zip', extensions: ['zip'] }],
    });
    if (result.success && result.path) {
      await handleAddSkillFromSource(result.path);
    }
  };

  const handleUploadFolder = async () => {
    const result = await window.electron.dialog.selectDirectory();
    if (result.success && result.path) {
      await handleAddSkillFromSource(result.path);
    }
  };

  const handleDownload = async () => {
    if (!downloadSource.trim() || isDownloading) return;
    setIsDownloading(true);
    setError('');
    const result = await skillService.downloadSkill(downloadSource.trim());
    setIsDownloading(false);
    if (!result.success) {
      setError(result.error || i18nService.t('skillDownloadFailed') || '导入失败');
      return;
    }
    if (result.skills) dispatch(setSkills(result.skills));
    setDownloadSource('');
    closeGithubImport();
  };

  return (
    <div className="flex-1 flex flex-col bg-base h-full">
      {/* Header */}
      <div className="draggable relative flex h-[60px] items-center justify-between pr-[40px] border-b border-border shrink-0">
        <div
          className="flex items-center gap-3"
          style={{
            paddingLeft: isMac ? (isCollapsing ? '128px' : '40px') : (isCollapsing ? '72px' : '40px'),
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
          <h1 className="text-[20px] font-semibold text-content">{i18nService.t('manageSkills')}</h1>
          <div className="h-[22px] px-2 rounded-[11px] bg-accent-bg flex items-center">
            <span className="text-[11px] text-accent-light">{skills.length} {i18nService.t('skillsCount') || '个技能'}</span>
          </div>
        </div>
        <div className="non-draggable flex items-center gap-3">
          {/* 搜索框 */}
          <div className="relative w-[280px]">
            <svg
              width="15" height="15" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-content-tertiary pointer-events-none"
            >
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={i18nService.t('searchSkills') || '搜索技能...'}
              className="w-full h-[34px] pl-9 pr-4 rounded-lg border border-border bg-surface-inset text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent"
            />
          </div>
          {/* 添加技能：JS mouseenter/leave 触发下拉菜单 */}
          <div className="relative" onMouseEnter={showMenu} onMouseLeave={scheduleHide}>
            <button
              type="button"
              className="h-[34px] px-3 rounded-lg border border-accent-border bg-accent-bg text-[13px] text-accent-pale hover:bg-accent-bg-hover transition-colors flex items-center gap-1.5 shrink-0"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {i18nService.t('addSkill') || '添加技能'}
            </button>
            {(dropdownVisible || isDropdownClosing) && (
              <div
                className="absolute right-0 top-full pt-1.5 z-50"
                onMouseEnter={showMenu}
                onMouseLeave={scheduleHide}
              >
                <div
                  className={`w-[200px] rounded-lg border border-[#33354C] bg-[#232536] p-1 shadow-[0_4px_16px_rgba(0,0,0,0.25)] ${isDropdownClosing ? 'animate-popover-out' : 'animate-popover-in'}`}
                  onAnimationEnd={() => {
                    if (isDropdownClosing) {
                      setDropdownVisible(false);
                      setIsDropdownClosing(false);
                    }
                  }}
                >
                  {/* 导入 ZIP 文件 */}
                  <button
                    type="button"
                    onClick={handleUploadZip}
                    className="w-full h-9 px-3 flex items-center gap-2.5 rounded-[6px] text-[13px] text-[#EAEAF0] hover:bg-accent-bg transition-colors"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="text-[#8E90A6] shrink-0">
                      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                      <polyline points="13 2 13 9 20 9" />
                      <line x1="10" y1="12" x2="14" y2="12" /><line x1="10" y1="16" x2="14" y2="16" /><line x1="12" y1="10" x2="12" y2="18" />
                    </svg>
                    {i18nService.t('uploadSkillZip') || '导入 ZIP 文件'}
                  </button>
                  {/* 导入文件夹 */}
                  <button
                    type="button"
                    onClick={handleUploadFolder}
                    className="w-full h-9 px-3 flex items-center gap-2.5 rounded-[6px] text-[13px] text-[#EAEAF0] hover:bg-accent-bg transition-colors"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="text-[#8E90A6] shrink-0">
                      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                      <polyline points="8 13 12 17 16 13" /><line x1="12" y1="17" x2="12" y2="9" />
                    </svg>
                    {i18nService.t('uploadSkillFolder') || '导入文件夹'}
                  </button>
                  {/* 从 GitHub 导入 */}
                  <button
                    type="button"
                    onClick={openGithubImport}
                    className="w-full h-9 px-3 flex items-center gap-2.5 rounded-[6px] text-[13px] text-[#EAEAF0] hover:bg-accent-bg transition-colors"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-accent-light shrink-0">
                      <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
                    </svg>
                    {i18nService.t('importFromGithub') || '从 GitHub 导入'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="px-[40px] py-6">
          {error && <div className="text-sm text-danger bg-danger/10 rounded-lg px-3 py-2 mb-4">{error}</div>}

          {/* Skills grid */}
          <div className="grid grid-cols-3 gap-4">
            {filtered.map((skill) => (
              <div
                key={skill.id}
                className="group rounded-[12px] border border-border bg-surface p-5 flex flex-col gap-3"
                onMouseEnter={(e) => handleCardMouseEnter(skill, e)}
                onMouseLeave={handleCardMouseLeave}
              >
                {/* Top: icon + name/desc */}
                <div className="flex items-start gap-[10px]">
                  <div className="w-9 h-9 rounded-[10px] bg-accent-bg flex items-center justify-center shrink-0">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="text-accent-light">
                      <path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.315 8.685a.98.98 0 0 1 .836-.276c.47.07.802.48.968.925a2.501 2.501 0 1 0 3.214-3.214c-.446-.166-.855-.497-.925-.968a.979.979 0 0 1 .276-.837l1.61-1.61A2.404 2.404 0 0 1 12 2c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.969a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <h3 className="text-[14px] font-semibold text-content leading-snug truncate">{skill.name}</h3>
                    {skill.description && (
                      <p className="text-[12px] text-content-tertiary line-clamp-2 leading-[1.5]">{skill.description}</p>
                    )}
                  </div>
                </div>
                {/* Footer: date + version + delete(hover) + toggle */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] text-content-tertiary">
                    {skill.version && (
                      <>
                        <span className="px-1.5 py-0.5 rounded bg-surface-hover font-medium">
                          v{skill.version}
                        </span>
                        <span>·</span>
                      </>
                    )}
                    <span>{formatSkillDate(skill)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {!skill.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => handleDelete(skill)}
                        className="opacity-0 group-hover:opacity-100 text-danger/60 hover:text-danger transition-opacity"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                      </button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={skill.enabled}
                      onClick={() => handleToggle(skill)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-[10px] transition-colors ${skill.enabled ? 'bg-accent' : 'bg-[#2A2C40] border border-[#3A3C50]'}`}
                    >
                      <span className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform ${skill.enabled ? 'bg-white translate-x-[18px]' : 'bg-content-secondary translate-x-0.5'}`} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-12 text-sm text-content-secondary">{i18nService.t('noSkillsAvailable')}</div>
          )}
        </div>
      </div>

      {/* Skill hover tooltip：外层只做定位（transform 不受动画影响），内层负责动画 */}
      {tooltipVisible && tooltipSkill && (
        <div
          className="fixed z-40 pointer-events-none"
          style={{
            left: `${tooltipPos.x}px`,
            top: `${tooltipPos.y}px`,
            transform: tooltipPos.above ? 'translateX(-50%) translateY(-100%)' : 'translateX(-50%)',
          }}
        >
          <div
            className={`max-w-[280px] min-w-[200px] bg-surface-elevated border border-border-elevated rounded-[12px] px-4 py-3 shadow-[var(--t-shadow-popover)] ${
              tooltipExiting ? 'animate-popover-out' : 'animate-popover-in'
            }`}
            onAnimationEnd={() => {
              if (tooltipExiting) {
                setTooltipVisible(false);
                setTooltipExiting(false);
                setTooltipSkill(null);
              }
            }}
          >
            <p className="text-[13px] font-semibold text-content mb-1.5 leading-snug">{tooltipSkill.name}</p>
            {tooltipSkill.description && (
              <p className="text-[11px] text-content-secondary leading-relaxed">{tooltipSkill.description}</p>
            )}
          </div>
        </div>
      )}

      {/* GitHub import modal（带进入/退出动画） */}
      {githubImportVisible && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center transition-colors duration-200 ${githubImportExiting ? 'bg-transparent' : 'bg-black/40'}`}
          onClick={closeGithubImport}
        >
          <div
            className={`w-full max-w-[480px] mx-4 bg-surface rounded-[14px] border border-border shadow-[0_8px_32px_rgba(0,0,0,0.38)] overflow-hidden ${githubImportExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
            onClick={(e) => e.stopPropagation()}
            onAnimationEnd={() => {
              if (githubImportExiting) {
                setGithubImportVisible(false);
                setGithubImportExiting(false);
              }
            }}
          >
            {/* 头部 */}
            <div className="px-6 py-5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="text-content shrink-0">
                  <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
                </svg>
                <h3 className="text-[16px] font-semibold text-content">{i18nService.t('githubImportTitle') || '从 GitHub 导入技能'}</h3>
              </div>
              <button
                type="button"
                onClick={closeGithubImport}
                className="w-7 h-7 flex items-center justify-center rounded-[6px] bg-surface-elevated border border-border text-content-secondary hover:bg-surface-hover"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            {/* 正文 */}
            <div className="px-6 py-6 space-y-4">
              <p className="text-[13px] text-content-tertiary leading-relaxed">
                {i18nService.t('githubImportDescription') || '输入 GitHub 仓库地址，自动导入技能包。支持公开仓库和私有仓库（需授权）。'}
              </p>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-content">{i18nService.t('githubImportUrlLabel') || '仓库地址'}</label>
                <div className="relative">
                  <svg
                    width="14" height="14" viewBox="0 0 24 24"
                    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-content-tertiary pointer-events-none"
                  >
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  <input
                    ref={inputRef}
                    autoFocus
                    value={downloadSource}
                    onChange={(e) => setDownloadSource(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleDownload(); }}
                    placeholder={i18nService.t('githubSkillPlaceholder') || 'https://github.com/username/skill-pack'}
                    className="w-full h-10 pl-9 pr-4 rounded-lg bg-surface-inset border border-accent-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent"
                  />
                </div>
                <p className="text-[11px] text-content-tertiary">{i18nService.t('githubImportExamples') || '示例: https://github.com/anthropic/lobster-skills'}</p>
              </div>
              {error && <div className="text-sm text-danger bg-danger/10 rounded-lg px-3 py-2">{error}</div>}
            </div>
            {/* 底部 */}
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button
                type="button"
                onClick={closeGithubImport}
                className="h-9 px-4 rounded-lg bg-surface-elevated border border-border text-[13px] text-content-secondary hover:bg-surface-hover"
              >
                {i18nService.t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!downloadSource.trim() || isDownloading}
                className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-[13px] font-medium flex items-center gap-1.5 disabled:opacity-50"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                {isDownloading ? i18nService.t('downloadingSkill') : i18nService.t('importSkill')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SkillsView;

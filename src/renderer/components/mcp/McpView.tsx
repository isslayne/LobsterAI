import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { i18nService } from '../../services/i18n';
import { mcpService } from '../../services/mcp';
import { mcpRegistry, mcpCategories } from '../../data/mcpRegistry';
import type { McpServerConfig, McpServerFormData, McpCategory, McpRegistryEntry } from '../../types/mcp';
import ConnectorIcon from '../icons/ConnectorIcon';

export interface McpViewProps {
  isSidebarCollapsed?: boolean;
  isCollapsing?: boolean;
  onToggleSidebar?: () => void;
  onNewChat?: () => void;
  updateBadge?: React.ReactNode;
}

type McpTab = 'installed' | 'marketplace';

const McpView: React.FC<McpViewProps> = ({ isSidebarCollapsed, isCollapsing, onToggleSidebar, onNewChat, updateBadge }) => {
  const isMac = window.electron.platform === 'darwin';
  const [servers, setServers] = useState<McpServerConfig[]>([]);
  const [activeTab, setActiveTab] = useState<McpTab>('installed');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<McpCategory | undefined>(undefined);
  const [error, setError] = useState('');

  // Edit/create modal state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editModalExiting, setEditModalExiting] = useState(false);
  const [editingServer, setEditingServer] = useState<McpServerConfig | null>(null);

  // Install modal state (for marketplace entries)
  const [installEntry, setInstallEntry] = useState<McpRegistryEntry | null>(null);
  const [installModalVisible, setInstallModalVisible] = useState(false);
  const [installModalExiting, setInstallModalExiting] = useState(false);
  const [installEnvValues, setInstallEnvValues] = useState<Record<string, string>>({});
  const [isInstalling, setIsInstalling] = useState(false);

  // Form state for edit/create
  const [formData, setFormData] = useState<McpServerFormData>({
    name: '',
    description: '',
    transportType: 'stdio',
    command: '',
    args: [],
    env: {},
    url: '',
  });
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const argsTextRef = useRef('');

  useEffect(() => {
    const load = async () => {
      const loaded = await mcpService.loadServers();
      setServers(loaded);
    };
    load();
  }, []);

  // Installed servers filtered
  const filteredServers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return servers;
    return servers.filter(s => s.name.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q));
  }, [servers, searchQuery]);

  // Marketplace entries filtered
  const filteredRegistry = useMemo(() => {
    let entries = mcpRegistry;
    if (selectedCategory) entries = entries.filter(e => e.category === selectedCategory);
    const q = searchQuery.trim().toLowerCase();
    if (q) entries = entries.filter(e => e.name.toLowerCase().includes(q) || i18nService.t(e.descriptionKey).toLowerCase().includes(q));
    return entries;
  }, [searchQuery, selectedCategory]);

  // Check if a registry entry is already installed
  const isInstalled = useCallback((entry: McpRegistryEntry) => {
    return servers.some(s => s.registryId === entry.id);
  }, [servers]);

  // --- Installed tab handlers ---
  const handleToggle = async (server: McpServerConfig) => {
    try {
      const updated = await mcpService.setServerEnabled(server.id, !server.enabled);
      setServers(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to toggle server');
    }
  };

  const handleDelete = async (server: McpServerConfig) => {
    const msg = i18nService.t('mcpDeleteConfirm').replace('{name}', server.name);
    if (!confirm(msg)) return;
    const result = await mcpService.deleteServer(server.id);
    if (result.success && result.servers) {
      setServers(result.servers);
    } else {
      setError(result.error || i18nService.t('mcpDeleteFailed'));
    }
  };

  const openEditModal = (server?: McpServerConfig) => {
    if (server) {
      setEditingServer(server);
      const argsStr = (server.args || []).join('\n');
      argsTextRef.current = argsStr;
      setFormData({
        name: server.name,
        description: server.description,
        transportType: server.transportType,
        command: server.command || '',
        args: server.args || [],
        env: server.env || {},
        url: server.url || '',
      });
    } else {
      setEditingServer(null);
      argsTextRef.current = '';
      setFormData({ name: '', description: '', transportType: 'stdio', command: '', args: [], env: {}, url: '' });
    }
    setFormError('');
    setEditModalVisible(true);
    setEditModalExiting(false);
  };

  const closeEditModal = () => {
    setEditModalExiting(true);
  };

  const handleSave = async () => {
    // Validate
    if (!formData.name.trim()) { setFormError(i18nService.t('mcpNameRequired')); return; }
    if (formData.transportType === 'stdio' && !formData.command?.trim()) { setFormError(i18nService.t('mcpCommandRequired')); return; }
    if ((formData.transportType === 'sse' || formData.transportType === 'http') && !formData.url?.trim()) { setFormError(i18nService.t('mcpUrlRequired')); return; }

    setIsSaving(true);
    setFormError('');
    const data = { ...formData, args: argsTextRef.current.split('\n').filter(a => a.trim()) };

    if (editingServer) {
      const result = await mcpService.updateServer(editingServer.id, data);
      if (result.success && result.servers) {
        setServers(result.servers);
        closeEditModal();
      } else {
        setFormError(result.error || i18nService.t('mcpUpdateFailed'));
      }
    } else {
      const result = await mcpService.createServer(data);
      if (result.success && result.servers) {
        setServers(result.servers);
        closeEditModal();
      } else {
        setFormError(result.error || i18nService.t('mcpCreateFailed'));
      }
    }
    setIsSaving(false);
  };

  // --- Marketplace handlers ---
  const openInstallModal = (entry: McpRegistryEntry) => {
    setInstallEntry(entry);
    const envInit: Record<string, string> = {};
    (entry.requiredEnvKeys || []).forEach(k => { envInit[k] = ''; });
    (entry.optionalEnvKeys || []).forEach(k => { envInit[k] = ''; });
    setInstallEnvValues(envInit);
    setInstallModalVisible(true);
    setInstallModalExiting(false);
    setFormError('');
  };

  const closeInstallModal = () => {
    setInstallModalExiting(true);
  };

  const handleInstall = async () => {
    if (!installEntry) return;
    // Validate required env keys
    for (const key of (installEntry.requiredEnvKeys || [])) {
      if (!installEnvValues[key]?.trim()) {
        setFormError(`${key} is required`);
        return;
      }
    }

    setIsInstalling(true);
    setFormError('');
    const env: Record<string, string> = {};
    Object.entries(installEnvValues).forEach(([k, v]) => { if (v.trim()) env[k] = v.trim(); });

    const data: McpServerFormData = {
      name: installEntry.name,
      description: i18nService.t(installEntry.descriptionKey),
      transportType: installEntry.transportType,
      command: installEntry.command,
      args: installEntry.defaultArgs,
      env,
      registryId: installEntry.id,
      githubUrl: installEntry.githubUrl,
    };

    const result = await mcpService.createServer(data);
    setIsInstalling(false);
    if (result.success && result.servers) {
      setServers(result.servers);
      closeInstallModal();
    } else {
      setFormError(result.error || i18nService.t('mcpCreateFailed'));
    }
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
          <h1 className="text-[20px] font-semibold text-content">{i18nService.t('mcpServers')}</h1>
          <div className="h-[22px] px-2 rounded-[11px] bg-accent-bg flex items-center">
            <span className="text-[11px] text-accent-light">{servers.length} {i18nService.t('mcpInstalled').toLowerCase()}</span>
          </div>
        </div>
        <div className="non-draggable flex items-center gap-3">
          {/* Search */}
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
              placeholder={i18nService.t('searchMcpServers')}
              className="w-full h-[34px] pl-9 pr-4 rounded-lg border border-border bg-surface-inset text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:ring-2 focus:shadow-focus-accent focus:border-accent"
            />
          </div>
          {/* Add custom server button */}
          <button
            type="button"
            onClick={() => openEditModal()}
            className="h-[34px] px-3 rounded-lg border border-accent-border bg-accent-bg text-[13px] text-accent-pale hover:bg-accent-bg-hover transition-colors flex items-center gap-1.5 shrink-0"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {i18nService.t('mcpCustom')}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-[40px] pt-4 flex gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('installed')}
          className={`px-3 h-8 rounded-lg text-[13px] font-medium transition-colors ${
            activeTab === 'installed' ? 'bg-surface-hover text-content' : 'text-content-secondary hover:text-content hover:bg-surface-hover'
          }`}
        >
          {i18nService.t('mcpInstalled')} ({servers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('marketplace')}
          className={`px-3 h-8 rounded-lg text-[13px] font-medium transition-colors ${
            activeTab === 'marketplace' ? 'bg-surface-hover text-content' : 'text-content-secondary hover:text-content hover:bg-surface-hover'
          }`}
        >
          {i18nService.t('mcpMarketplace')}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="px-[40px] py-6">
          {error && <div className="text-sm text-danger bg-danger-bg rounded-lg px-3 py-2 mb-4">{error}</div>}

          {activeTab === 'installed' && (
            <>
              {filteredServers.length === 0 ? (
                <div className="text-center py-12">
                  <ConnectorIcon className="h-12 w-12 text-content-tertiary mx-auto mb-3 opacity-40" />
                  <p className="text-sm text-content-secondary">{i18nService.t('mcpNoInstalledServers')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-4">
                  {filteredServers.map((server) => (
                    <div
                      key={server.id}
                      className="group rounded-[12px] border border-border bg-surface p-5 flex flex-col gap-3"
                    >
                      {/* Top: icon + name/desc */}
                      <div className="flex items-start gap-[10px]">
                        <div className="w-9 h-9 rounded-[10px] bg-accent-bg flex items-center justify-center shrink-0">
                          <ConnectorIcon className="h-[18px] w-[18px] text-accent-light" />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <h3 className="text-[14px] font-semibold text-content leading-snug truncate">{server.name}</h3>
                          {server.description && (
                            <p className="text-[12px] text-content-tertiary line-clamp-2 leading-[1.5]">{server.description}</p>
                          )}
                        </div>
                      </div>
                      {/* Footer: transport type + actions */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-[11px] text-content-tertiary">
                          <span className="px-1.5 py-0.5 rounded bg-surface-hover font-medium">
                            {server.transportType}
                          </span>
                          {server.githubUrl && (
                            <>
                              <span>·</span>
                              <a href={server.githubUrl} target="_blank" rel="noopener noreferrer" className="hover:text-accent-light">GitHub</a>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => openEditModal(server)}
                            className="opacity-0 group-hover:opacity-100 text-content-tertiary hover:text-content transition-opacity"
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>
                          </button>
                          {/* Delete */}
                          {!server.isBuiltIn && (
                            <button
                              type="button"
                              onClick={() => handleDelete(server)}
                              className="opacity-0 group-hover:opacity-100 text-danger/60 hover:text-danger transition-opacity"
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                            </button>
                          )}
                          {/* Toggle */}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={server.enabled}
                            onClick={() => handleToggle(server)}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-[10px] transition-colors ${server.enabled ? 'bg-accent' : 'bg-[#2A2C40] border border-[#3A3C50]'}`}
                          >
                            <span className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform ${server.enabled ? 'bg-white translate-x-[18px]' : 'bg-content-secondary translate-x-0.5'}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'marketplace' && (
            <>
              {/* Category filter */}
              <div className="flex gap-1.5 mb-6 flex-wrap">
                {mcpCategories.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setSelectedCategory(cat.value)}
                    className={`px-3 h-7 rounded-lg text-[12px] font-medium transition-colors ${
                      selectedCategory === cat.value ? 'bg-accent-bg text-accent-light border border-accent-border' : 'bg-surface text-content-secondary border border-border hover:text-content hover:bg-surface-hover'
                    }`}
                  >
                    {i18nService.t(cat.key)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-4">
                {filteredRegistry.map((entry) => {
                  const installed = isInstalled(entry);
                  return (
                    <div
                      key={entry.id}
                      className="rounded-[12px] border border-border bg-surface p-5 flex flex-col gap-3"
                    >
                      <div className="flex items-start gap-[10px]">
                        <div className="w-9 h-9 rounded-[10px] bg-accent-bg flex items-center justify-center shrink-0">
                          <ConnectorIcon className="h-[18px] w-[18px] text-accent-light" />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <h3 className="text-[14px] font-semibold text-content leading-snug truncate">{entry.name}</h3>
                          <p className="text-[12px] text-content-tertiary line-clamp-2 leading-[1.5]">{i18nService.t(entry.descriptionKey)}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-[11px] text-content-tertiary">
                          <span className="px-1.5 py-0.5 rounded bg-surface-hover font-medium">{entry.transportType}</span>
                          <span>·</span>
                          <span>{i18nService.t(entry.categoryKey)}</span>
                        </div>
                        {installed ? (
                          <span className="text-[11px] text-accent-light font-medium">{i18nService.t('mcpInstalled')}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openInstallModal(entry)}
                            className="h-7 px-3 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12px] font-medium transition-colors"
                          >
                            {i18nService.t('mcpInstall')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Edit/Create Modal */}
      {editModalVisible && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center transition-colors duration-200 ${editModalExiting ? 'bg-transparent' : 'bg-black/40'}`}
          onClick={closeEditModal}
        >
          <div
            className={`w-full max-w-[520px] mx-4 bg-surface rounded-[14px] border border-border shadow-[0_8px_32px_rgba(0,0,0,0.38)] overflow-hidden ${editModalExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
            onClick={(e) => e.stopPropagation()}
            onAnimationEnd={() => {
              if (editModalExiting) {
                setEditModalVisible(false);
                setEditModalExiting(false);
              }
            }}
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-border flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-content">
                {editingServer ? i18nService.t('editMcpServer') : i18nService.t('addMcpServer')}
              </h3>
              <button
                type="button"
                onClick={closeEditModal}
                className="w-7 h-7 flex items-center justify-center rounded-[6px] bg-surface-elevated border border-border text-content-secondary hover:bg-surface-hover"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            {/* Body */}
            <div className="px-6 py-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {/* Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-content">{i18nService.t('mcpServerName')}</label>
                <input
                  value={formData.name}
                  onChange={(e) => setFormData(f => ({ ...f, name: e.target.value }))}
                  placeholder={i18nService.t('mcpServerNamePlaceholder')}
                  className="w-full h-10 px-3 rounded-lg bg-surface-inset border border-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent"
                />
              </div>
              {/* Description */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-content">{i18nService.t('mcpServerDescription')}</label>
                <input
                  value={formData.description}
                  onChange={(e) => setFormData(f => ({ ...f, description: e.target.value }))}
                  placeholder={i18nService.t('mcpServerDescriptionPlaceholder')}
                  className="w-full h-10 px-3 rounded-lg bg-surface-inset border border-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent"
                />
              </div>
              {/* Transport type */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-content">{i18nService.t('mcpTransportType')}</label>
                <select
                  value={formData.transportType}
                  onChange={(e) => setFormData(f => ({ ...f, transportType: e.target.value as McpServerFormData['transportType'] }))}
                  className="w-full h-10 px-3 rounded-lg bg-surface-inset border border-border text-[13px] text-content focus:outline-none focus:border-accent"
                >
                  <option value="stdio">{i18nService.t('mcpTransportStdio')}</option>
                  <option value="sse">{i18nService.t('mcpTransportSse')}</option>
                  <option value="http">{i18nService.t('mcpTransportHttp')}</option>
                </select>
              </div>
              {/* Command (stdio) */}
              {formData.transportType === 'stdio' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-content">{i18nService.t('mcpCommand')}</label>
                    <input
                      value={formData.command || ''}
                      onChange={(e) => setFormData(f => ({ ...f, command: e.target.value }))}
                      placeholder={i18nService.t('mcpCommandPlaceholder')}
                      className="w-full h-10 px-3 rounded-lg bg-surface-inset border border-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-content">{i18nService.t('mcpArgs')}</label>
                    <textarea
                      defaultValue={argsTextRef.current}
                      onChange={(e) => { argsTextRef.current = e.target.value; }}
                      placeholder={i18nService.t('mcpArgsPlaceholder')}
                      rows={3}
                      className="w-full px-3 py-2 rounded-lg bg-surface-inset border border-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent resize-none"
                    />
                  </div>
                </>
              )}
              {/* URL (sse/http) */}
              {(formData.transportType === 'sse' || formData.transportType === 'http') && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-content">{i18nService.t('mcpUrl')}</label>
                  <input
                    value={formData.url || ''}
                    onChange={(e) => setFormData(f => ({ ...f, url: e.target.value }))}
                    placeholder={i18nService.t('mcpUrlPlaceholder')}
                    className="w-full h-10 px-3 rounded-lg bg-surface-inset border border-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent"
                  />
                </div>
              )}
              {formError && <div className="text-sm text-danger bg-danger-bg rounded-lg px-3 py-2">{formError}</div>}
            </div>
            {/* Footer */}
            <div className="px-6 py-4 border-t border-border flex justify-end gap-3">
              <button
                type="button"
                onClick={closeEditModal}
                className="h-9 px-4 rounded-lg bg-surface-elevated border border-border text-[13px] text-content-secondary hover:bg-surface-hover"
              >
                {i18nService.t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-[13px] font-medium disabled:opacity-50"
              >
                {isSaving ? '...' : i18nService.t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Install Modal (Marketplace) */}
      {installModalVisible && installEntry && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center transition-colors duration-200 ${installModalExiting ? 'bg-transparent' : 'bg-black/40'}`}
          onClick={closeInstallModal}
        >
          <div
            className={`w-full max-w-[480px] mx-4 bg-surface rounded-[14px] border border-border shadow-[0_8px_32px_rgba(0,0,0,0.38)] overflow-hidden ${installModalExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
            onClick={(e) => e.stopPropagation()}
            onAnimationEnd={() => {
              if (installModalExiting) {
                setInstallModalVisible(false);
                setInstallModalExiting(false);
                setInstallEntry(null);
              }
            }}
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[8px] bg-accent-bg flex items-center justify-center">
                  <ConnectorIcon className="h-4 w-4 text-accent-light" />
                </div>
                <h3 className="text-[16px] font-semibold text-content">{i18nService.t('mcpInstall')} {installEntry.name}</h3>
              </div>
              <button
                type="button"
                onClick={closeInstallModal}
                className="w-7 h-7 flex items-center justify-center rounded-[6px] bg-surface-elevated border border-border text-content-secondary hover:bg-surface-hover"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            {/* Body */}
            <div className="px-6 py-6 space-y-4">
              <p className="text-[13px] text-content-tertiary leading-relaxed">{i18nService.t(installEntry.descriptionKey)}</p>
              {/* Required env keys */}
              {installEntry.requiredEnvKeys && installEntry.requiredEnvKeys.length > 0 && (
                <div className="space-y-3">
                  <label className="block text-xs font-medium text-content">{i18nService.t('mcpRequiredConfig')}</label>
                  {installEntry.requiredEnvKeys.map((key) => (
                    <div key={key} className="space-y-1">
                      <label className="block text-[11px] text-content-tertiary font-mono">{key}</label>
                      <input
                        value={installEnvValues[key] || ''}
                        onChange={(e) => setInstallEnvValues(v => ({ ...v, [key]: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg bg-surface-inset border border-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent font-mono"
                      />
                    </div>
                  ))}
                </div>
              )}
              {/* Optional env keys */}
              {installEntry.optionalEnvKeys && installEntry.optionalEnvKeys.length > 0 && (
                <div className="space-y-3">
                  <label className="block text-xs font-medium text-content">{i18nService.t('mcpOptionalConfig')}</label>
                  {installEntry.optionalEnvKeys.map((key) => (
                    <div key={key} className="space-y-1">
                      <label className="block text-[11px] text-content-tertiary font-mono">{key}</label>
                      <input
                        value={installEnvValues[key] || ''}
                        onChange={(e) => setInstallEnvValues(v => ({ ...v, [key]: e.target.value }))}
                        className="w-full h-9 px-3 rounded-lg bg-surface-inset border border-border text-[13px] text-content placeholder-content-tertiary focus:outline-none focus:border-accent font-mono"
                      />
                    </div>
                  ))}
                </div>
              )}
              {formError && <div className="text-sm text-danger bg-danger-bg rounded-lg px-3 py-2">{formError}</div>}
            </div>
            {/* Footer */}
            <div className="px-6 py-4 border-t border-border flex items-center justify-between">
              <a
                href={installEntry.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12px] text-content-tertiary hover:text-accent-light flex items-center gap-1"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="shrink-0">
                  <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
                </svg>
                {i18nService.t('mcpViewOnGithub')}
              </a>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeInstallModal}
                  className="h-9 px-4 rounded-lg bg-surface-elevated border border-border text-[13px] text-content-secondary hover:bg-surface-hover"
                >
                  {i18nService.t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={isInstalling}
                  className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-[13px] font-medium flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isInstalling ? '...' : i18nService.t('mcpInstall')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default McpView;

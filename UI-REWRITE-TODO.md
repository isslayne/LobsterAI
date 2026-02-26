# UI 重写待办清单

> 基于 Phase 1-5 全面审查生成。旧代码参考: `src/renderer-bak/`
> 设计稿: `/Users/layne/Documents/ai/pencil/lobster-tahoe-theme-v1.0.pen`

---

## Phase 4 缺失项（Cowork 主界面）

### CRITICAL

- [x] **SessionDetail 导出/分享** ✅ (简化版 exportSessionResultImage，非 canvas 拼接)

- [x] **SessionDetail Header 完整菜单** ✅ (重命名、置顶、分享/导出、删除确认弹窗)

- [x] **SessionDetail 沙箱路径映射** ✅ (sandboxPaths.ts 独立模块，完整搬迁所有映射函数)

### HIGH

- [ ] **PromptInput 缺少 FolderSelectorPopover**
  - 旧代码: `renderer-bak/components/cowork/FolderSelectorPopover.tsx` (独立组件)
  - 当前: 用简单的 `dialog.selectDirectory()` 替代，缺少最近目录历史列表
  - 影响: 用户体验降级

- [x] **PromptInput 缺少 SkillsButton + ActiveSkillBadge** ✅
  - 已实现：技能按钮 + 已选技能 chip，通过 Redux activeSkillIds 管理

- [x] **PromptInput ModelSelector pill** ✅ (sparkles icon + 模型名 + chevron)

### MEDIUM

- [x] **MarkdownContent 代码语法高亮** ✅ (react-syntax-highlighter + oneDark)

- [x] **MarkdownContent 代码块复制按钮** ✅
  - 旧代码: `renderer-bak/components/MarkdownContent.tsx` (ClipboardDocumentIcon + navigator.clipboard)
  - 当前: 无

- [x] **MarkdownContent 缺少 LaTeX 数学公式支持** ✅
  - 已实现：remark-math + rehype-katex + katex CSS 导入

- [x] **MarkdownContent 缺少本地文件路径解析** ✅
  - 已实现：5 个 helper 函数 + link 组件支持本地路径点击打开（shell.openPath）

- [x] **CoworkView QuickAction 已连接** ✅ (点击 action → 展开 prompts → 点击填充输入框)

- [x] **CoworkView 缺少 ModelSelector 在 Header 中** ✅
  - 已实现：ModelSelector 位于 PromptInput 底部工具栏（悬停展开下拉，含进入/退出动画）

- [x] **WindowTitleBar 组件缺失** ✅
  - 已实现：`components/window/WindowTitleBar.tsx`，集成到 App.tsx，仅 Windows 渲染

### TTFT 性能优化（会话首 token 响应延迟）

- [x] **Fix 1: 解除 generateSessionTitle 对 startSession 的阻塞** ✅
  - 文件: `src/renderer/components/cowork/CoworkView.tsx`
  - 改动: 移除 `Promise.all` 等待标题生成，startSession 立即执行，标题异步后台更新（`renameSession`）
  - 效果: 新会话减少 2-5 秒阻塞

- [x] **Fix 2: 缓存 resolveSystemProxy 结果** ✅
  - 文件: `src/main/libs/coworkUtil.ts`
  - 改动: 模块级 `cachedProxyResult` + 5 分钟 TTL
  - 效果: envSetup 从 0-500ms 降至 1-3ms（缓存命中后）

- [x] **Fix 3: 缓存 findWorkspaceFileByName 结果** ✅
  - 文件: `src/main/libs/coworkRunner.ts`
  - 改动: `workspaceFileCache` Map + 1 分钟 TTL
  - 效果: 重复文件搜索 0ms（缓存命中）

- [x] **TTFT 埋点** ✅
  - 文件: `src/main/libs/coworkRunner.ts` (`runClaudeCodeLocal`)
  - 改动: 4 段计时（envSetup / sdkLoad / queryInit / sinceQueryInit）+ coworkLog 输出
  - 验证数据: 端到端 TTFT 从 8-10s 降至 ~640-684ms（提升 12-15 倍）

- [ ] **Fix 4: 子进程预热（deferred）** — **LOW 优先级**
  - 利用 SDK `spawnClaudeCodeProcess` hook 预热子进程，减少 fork+V8 冷启动
  - 实测 `queryInit` 仅 3-6ms、`sinceQueryInit` ~640ms（含网络 RTT），当前无明显收益
  - 后续根据实际用户反馈和埋点数据决定是否实施

### 本 Session 新增 — Sidebar SessionItem 交互问题

- [x] **SessionItem Context Menu：hover 触发 + 移入菜单不消失** ✅
  - 方案: `onMouseEnter` 在 `...` 按钮打开菜单；容器 `onMouseLeave` 用 `relatedTarget` 检查是否移向菜单；菜单 `onMouseLeave` 直接关闭

- [x] **SessionItem 置顶项 hover 交互与菜单显示** ✅ (随上同修复)

- [x] **SessionItem 删除弹窗背景色** ✅ (`bg-black/50` → `bg-black/80`)

---

## Phase 5 缺失项（弹窗与通用组件）

### CRITICAL — Settings

- [ ] **SettingsModel 需要完整重写** (~500 行)
  - 缺少: 10 provider 完整元数据（icon SVG + label）
  - 缺少: 双面板布局（左 40% provider 列表 + 右 60% 详情）
  - 缺少: Provider 启用/禁用智能开关（无 API key 时禁止启用）
  - 缺少: API Format 选择器（Anthropic/OpenAI 切换）
  - 缺少: Test Connection 按钮
  - 缺少: 高级模型 CRUD 弹窗（添加/编辑/删除，表单验证）
  - 缺少: Provider 导入/导出（AES-GCM 加密）
  - 旧代码: `renderer-bak/Settings.tsx:98-225, 815-1404, 1863-2380`
  - 依赖: `services/encryption.ts`, `constants/app.ts`

- [ ] **Settings 缺少 Cowork Sandbox tab** (~200 行)
  - 旧代码: `renderer-bak/Settings.tsx:1625-1725`
  - 功能: 执行模式选择、沙箱状态检测、下载进度条、安装按钮
  - IPC: `coworkService.getSandboxStatus()`, `installSandbox()`, `onSandboxDownloadProgress()`

- [ ] **Settings 缺少 Cowork Memory tab** (~250 行)
  - 旧代码: `renderer-bak/Settings.tsx:1727-1860, 2382-2432`
  - 功能: Memory 启用/禁用、LLM Judge 开关、Memory 条目 CRUD、统计信息
  - IPC: `coworkService.listMemoryEntries()`, `getMemoryStats()`, `createMemoryEntry()`, `updateMemoryEntry()`, `deleteMemoryEntry()`

- [ ] **Settings 缺少 IM tab** (~200 行)
  - 旧代码: `renderer-bak/components/im/IMSettings.tsx`
  - 功能: DingTalk/Feishu/Telegram/Discord 网关配置、启停、状态
  - IPC: `imService.updateConfig()`, `startGateway()`, `stopGateway()`, `testGateway()`

- [ ] **Settings 缺少 Email tab** (~100 行)
  - 旧代码: `renderer-bak/components/skills/EmailSkillConfig.tsx`
  - 功能: SMTP 配置、连接测试

- [ ] **Settings.tsx 需要添加新 tab 到 TAB_ITEMS 并渲染**

### CRITICAL — ScheduledTasks

- [ ] **ScheduledTasksView 严重不完整** (~1200 行缺失)
  - 缺少: `TaskForm.tsx` — 任务创建/编辑表单（cron/interval/at 调度、prompt、工作目录）
  - 缺少: `TaskDetail.tsx` — 单个任务详情页（状态、运行历史、手动执行）
  - 缺少: `TaskRunHistory.tsx` — 单任务运行记录列表
  - 缺少: `AllRunsHistory.tsx` — 全局运行历史
  - 缺少: `DeleteConfirmModal.tsx` — 删除确认弹窗
  - 旧代码: `renderer-bak/components/scheduledTasks/` (6 个文件，1449 行总计)
  - 当前: 只有一个简单的任务表格，无法创建/编辑任务

### HIGH — Skills

- [x] **SkillsView 缺少本地目录导入** ✅
  - 已实现：SkillsView.tsx 有"导入文件夹"选项，调用 dialog.selectDirectory()

### MEDIUM — Toast/动画

- [ ] **Toast 缺少退出动画**
  - 当前: 只有 `animate-toast-in` 入场，消失时直接卸载 DOM
  - 应该: 先播放 `animate-toast-out`，动画结束后再卸载

- [ ] **QuestionWizard 未迁移**
  - 旧代码: `renderer-bak/components/cowork/CoworkQuestionWizard.tsx` (447 行)
  - 当前: PermissionModal 内联处理单问题，但多问题向导式 UI 缺失
  - App.tsx 旧代码: 根据 `questions.length > 1` 选择 QuestionWizard vs PermissionModal

### LOW

- [ ] **useAppInit 中 i18n 订阅回调为空**
  - `hooks/useAppInit.ts:85-89` — subscribe 回调不触发 re-render
  - App.tsx 中有独立的 `forceLanguageRefresh` 处理，功能未受影响但架构不整洁

- [ ] **session 崩溃后重试报 "No conversation found"（pre-existing bug，与 UI 重写无关）**
  - 现象: Claude Code 子进程崩溃（OOM/SIGABRT）后，对同一 session 重试提交消息，报 `No conversation found with session ID: xxx`，session 永久卡死
  - 根因: `coworkRunner.ts` `handleError()` 只更新 `status: error`，但未清除 `claudeSessionId`。下次重试时 runner 用残留 ID 作为 `resume` 参数，Claude Code 本地找不到该会话
  - 修复: `src/main/libs/coworkRunner.ts` 约第 4422 行，改为 `this.store.updateSession(sessionId, { status: 'error', claudeSessionId: null })`

---

## Phase 6 待办（收尾 + 测试，尚未开始）

### 代码清洁度

- [ ] `grep -r "claude-" src/renderer/` → 确认零匹配（排除 config.ts 模型名）
- [ ] `grep -r "dark:" src/renderer/components/` → 确认零匹配
- [ ] `grep -rn "!important" src/renderer/` → 确认仅 prefers-reduced-motion 处
- [ ] 清理所有 `void` 语句（用于临时压制 TS 未使用变量警告）
- [ ] 清理未使用的 import

### 全量功能回归测试

- [ ] Cowork：新建会话 → 发送消息 → 流式回复 → 工具权限审批/拒绝 → 停止
- [ ] 会话管理：重命名、置顶、删除、切换、搜索
- [ ] 视图切换：cowork ↔ skills ↔ scheduledTasks
- [ ] Settings：所有 tab 打开/切换、保存配置、主题切换、语言切换
- [ ] 快捷键：Cmd+K / Cmd+' / Cmd+,
- [ ] Toast：弹出 + 自动消失
- [ ] 文件拖放附件
- [ ] 模型选择器
- [ ] 技能选择/管理
- [ ] 定时任务创建/启停/运行记录
- [ ] 窗口标题栏（Windows）
- [ ] 更新 Badge + Modal

### 视觉一致性终审

- [ ] 帧 `nj4g2` (Welcome) vs 实际截图
- [ ] 帧 `oTKlg` (Main Screen) vs 实际截图
- [ ] 帧 `q63Ey` (Settings) vs 实际截图
- [ ] 帧 `P84H1` (Scheduled Tasks) vs 实际截图
- [ ] 帧 `yHXKQ` (技能管理) vs 实际截图
- [ ] 帧 `YbmkG` (搜索交互) vs 实际截图
- [ ] 帧 `wO0I9` (UI Components) vs 实际截图
- [ ] 帧 `46skL` (交互动画规范) — timing/easing/transform 全部对照

### 动画专项验证

- [ ] Sidebar 展开/收起 (320ms spring / 280ms ease-out)
- [ ] Toast 入场/退场动画
- [ ] Modal 入场/退场动画
- [ ] Popover 入场/退场动画
- [ ] 列表 stagger 动画
- [ ] 按钮 hover/active 状态
- [ ] 侧边栏 content fade-in/out
- [ ] Settings tab 切换内容动画

---

## 统计

| 严重度 | Phase 4 | Phase 5 | Phase 6 | 总计 |
|--------|---------|---------|---------|------|
| CRITICAL | 3 | 7 | - | 10 |
| HIGH | 3 | 1 | - | 4 |
| MEDIUM | 6 | 2 | - | 8 |
| LOW | - | 1 | - | 1 |
| Phase 6 项 | - | - | 25+ | 25+ |

**预估工作量**: ~2500-3000 行新代码

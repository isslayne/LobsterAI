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
  - 改动: 5 段计时（envSetup / sdkLoad / queryInit / sinceQueryInit / first text stream_event）+ coworkLog 输出
  - 验证数据:
    - envSetup=2-3ms, sdkLoad=0-30ms, queryInit=3-9ms → SDK 加载链路极快
    - system/init (fork+CLI 启动) totalSinceStart=~850ms
    - **first text stream_event elapsedMs=7308-9237ms**（端到端 TTFT）
    - 根因: V1 `query()` 每轮 fork 新进程 → 重新加载 11MB `cli.js` + 读会话历史 + API 请求
    - 对比: 其他工具直接调 API 仅 2-3s，SDK resume 开销约 4-5s

- [x] **Fix 4: V1 Stream Input 模式复用子进程** ✅
  - 文件: `src/main/libs/coworkRunner.ts`（`AsyncQueue` + `initPersistentProcess` + `sendToExistingProcess` + `consumePersistentEvents`）
  - 文件: `src/main/coworkStore.ts`（`persistentProcess: boolean` 配置，默认 `true`）
  - 方案: V1 `query()` 传 async iterable 作为 prompt → SDK 保持子进程存活 → 后续轮直接 enqueue 消息
  - 实测: 后续轮 TTFT 从 **7-9s 降至 1.2-2.0s**（提升 4-7 倍）
  - `First event` 仅 5-6ms（入队即达），`First text` 1.2-2.0s（纯 API 延迟）
  - 旧模式完整保留为 `runClaudeCodeLocalClassic()`，`persistentProcess: false` 可切回

### 本 Session 新增 — Sidebar SessionItem 交互问题

- [x] **SessionItem Context Menu：hover 触发 + 移入菜单不消失** ✅
  - 方案: `onMouseEnter` 在 `...` 按钮打开菜单；容器 `onMouseLeave` 用 `relatedTarget` 检查是否移向菜单；菜单 `onMouseLeave` 直接关闭

- [x] **SessionItem 置顶项 hover 交互与菜单显示** ✅ (随上同修复)

- [x] **SessionItem 删除弹窗背景色** ✅ (`bg-black/50` → `bg-black/80`)

---

## Phase 5 缺失项（弹窗与通用组件）

### CRITICAL — Settings

- [x] **SettingsModel 完整重写** ✅ (650+ 行，Provider 双面板、启用/禁用、API Format、Test Connection、模型 CRUD、导入/导出 AES-GCM)

- [x] **Settings Cowork Sandbox tab** ✅ (233 行，执行模式选择、沙箱状态检测、下载进度条、安装按钮)

- [x] **Settings Cowork Memory tab** ✅ (Memory 启禁、LLM Judge 开关、条目 CRUD、统计信息、搜索)

- [x] **Settings IM tab** ✅ (DingTalk/Feishu/Telegram/Discord 4 平台、网关配置、连接测试、媒体目录)

- [x] **Settings Email tab** ✅ (290 行，6 个邮箱预设、IMAP/SMTP 高级配置、连接测试、自动持久化)

- [x] **Settings.tsx TAB_ITEMS 全部注册** ✅ (8 个 tab: general/model/im/email/coworkMemory/coworkSandbox/shortcuts/about)

### CRITICAL — ScheduledTasks

- [x] **ScheduledTasks 完整重写** ✅ (5 个组件共 2032 行: ScheduledTasksView/TaskForm/TaskDetail/TaskRunHistory/AllRunsHistory，含删除确认弹窗、cron/interval/at 调度、手动执行)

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

| 严重度 | Phase 4 | Phase 5 | Phase 6 | 总计 | 完成 |
|--------|---------|---------|---------|------|------|
| CRITICAL | 3 ✅ | 7 ✅ | - | 10 | 10 ✅ |
| HIGH | 3 ✅ | 1 ✅ | - | 4 ✅ | 4 ✅ |
| MEDIUM | 6 ✅ | 0/2 | - | 6/8 | 6 |
| LOW | - | 0/2 | - | 0/2 | 0 |
| Phase 6 项 | - | - | 0/25+ | 0/25+ | 0 |

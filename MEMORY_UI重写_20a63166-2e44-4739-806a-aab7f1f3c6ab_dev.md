# Session Memory: UI重写

**Session**: 20a63166-2e44-4739-806a-aab7f1f3c6ab
**Branch**: dev
**Date**: 2026-02-21
**Project**: /Users/layne/develop/ai/LobsterAI

## Key Discussions

- LobsterAI Electron+React 全面 UI 重写（Phase 1-5），从零基于 Tahoe 设计稿重建 Renderer 层
- CSS 变量驱动多主题架构（`[data-theme="tahoe"]`），消除所有 `claude-*` / `dark:` 类名
- Welcome 页面 UI 还原：Logo/标题/PromptInput Toolbar/Quick Action Cards/发送按钮背景色
- 技能 Popover 和 SessionItem Context Menu 的 hover 交互实现与踩坑
- `relatedTarget` 方案解决 hover 弹窗在按钮→菜单间移动时消失的问题
- 延迟 timer（setTimeout）是 hack，不用；正确方案是同容器 + `relatedTarget`
- `inline style` 违反最佳实践，通过主题 CSS 变量 + Tailwind token 解决

## Decisions Made

- `@import` 必须在 `@tailwind` 指令之前（Vite/PostCSS 关键顺序）
- `bg-accent/20` 在 CSS 变量模式下无效，改用 `bg-accent-bg-hover` 等专用 rgba token
- Hover Popover 用同容器 `onMouseEnter/Leave` + `relatedTarget` 检查，不用 timer
- 发送按钮背景用 `--t-accent-bg-hover: rgba(124,110,246,0.19)`，Tailwind token `bg-accent-bg-hover`
- `--t-surface-hover` 改为 `#282A3E`（设计稿的 hover 态，比之前 `#242830` 更亮更紫）
- SessionItem 的所有 context menu / hover 相关改动已**回退**到 git 原始状态（越改越糟）

## Open Issues

- **SessionItem 3 个未解决问题**（已回退，需重新正确实现）：
  1. Context Menu：应 hover 触发（目前是 click），移入菜单不消失
  2. 置顶项 hover 时 menu 正常工作（pin icon 始终显示时的 hover 问题）
  3. 删除弹窗背景太透明（`bg-black/50` → 需更不透明）
- Phase 5 大量 Settings 功能缺失：SettingsModel 完整重写、Sandbox/Memory/IM/Email tab
- ScheduledTasksView 严重不完整（缺 TaskForm/TaskDetail/RunHistory）
- Phase 4 ModelSelector 点击弹窗未实现（目前只是 pill 显示）
- MarkdownContent 缺 LaTeX、文件路径解析

## Action Items

1. **正确修复 SessionItem context menu**：用 `relatedTarget` 方案，不要 timer，一次做对
2. 补全 Settings 的 SettingsModel（最大工作量，约 500 行）
3. 实现 ScheduledTasksView 完整功能
4. Phase 6 全量视觉验证（8 帧设计稿逐帧对比）

## Technical Context

- **主题系统**：`src/renderer/styles/themes/tahoe.css` → CSS 变量 → `tailwind.config.js` 消费
- **设计稿**：`/Users/layne/Documents/ai/pencil/lobster-tahoe-theme-v1.0.pen`
- **待办清单**：`UI-REWRITE-TODO.md`（项目根目录）
- **旧代码参考**：`src/renderer-bak/`（只读）
- **electron:dev** 已在另一个 terminal 运行，用 Electron MCP 截图验证
- **关键陷阱**：
  - `bg-accent/20` CSS 变量模式下无效 → 用 rgba token
  - Absolute 定位不扩展父容器 hit area → `relatedTarget` 方案
  - 延迟 timer 是 hack → 用 `relatedTarget`

## Code Changes This Session

- `src/renderer/styles/themes/tahoe.css` — `--t-surface-hover: #282A3E`，添加 `--t-accent-bg-hover/strong`
- `tailwind.config.js` — `accent-bg-hover`, `accent-bg-strong` token
- `src/renderer/index.css` — 清理 hack 的 `.send-button` class
- `src/renderer/components/cowork/CoworkView.tsx` — Welcome 页面 Logo/标题/Quick Actions 修复
- `src/renderer/components/cowork/PromptInput.tsx` — Toolbar 重写（附件+技能popover+目录|模型+发送）、技能 Popover（hover 触发，relatedTarget 方案）、发送按钮 `bg-accent-bg-hover`
- `src/renderer/components/cowork/SessionDetail.tsx` — Header 完整菜单（重命名/置顶/导出/删除确认）
- `src/renderer/components/cowork/sandboxPaths.ts` — 沙箱路径映射工具（新建）
- `src/renderer/components/shared/MarkdownContent.tsx` — 语法高亮 + 代码复制按钮
- `src/renderer/components/sidebar/SessionItem.tsx` — **已 git checkout 回退到原始状态**
- `src/renderer/components/settings/Settings.tsx` + 子组件 — 基础框架

# Renderer UI 全面重写计划

## Context

彻底删除现有所有 UI 代码（components、CSS、Tailwind 配置、App.tsx），从零基于 Tahoe 设计稿重建 UI 层。保留全部业务逻辑不动。

**原因**：现有 UI 层有 576 处 `claude-*` 硬编码样式散布在 37 个文件中，渐进替换不如推倒重来干净。同时建立可扩展的多主题架构。

---

## 开发规范（贯穿所有 Phase）

### R1. 100% 还原 Pencil 设计稿

- 每个组件完成后，使用 `mcp__pencil__get_screenshot` 截取对应设计帧
- 使用 `npm run electron:dev` 启动应用，通过 Electron/Chrome MCP 截图实际界面
- **逐像素比对**：色值、间距（px）、圆角、字号、字重、行高、letter-spacing
- 动画必须严格匹配交互规范帧（timing、easing、transform）
- 发现偏差立即修正，不留 "大致差不多" 的妥协

### R2. 样式最佳实践

- **语义化命名**：`bg-base`, `text-content-secondary`, `border-elevated` — 表达用途，不含品牌名
- **禁止 `!important`**：所有样式通过正确的层级和特异性解决
  - 唯一例外：`@media (prefers-reduced-motion)` 中的 `0.01ms !important`（无障碍标准做法）
- **禁止 `a:b` 式类名**：不使用 BEM 双下划线 `__` 或 Tailwind arbitrary `[color:red]` 等非语义写法
- **Tailwind 优先**：样式尽量通过 Tailwind utility class 完成，自定义 CSS 只用于 Tailwind 无法表达的场景（如 keyframes、复杂 transition、webkit 私有属性）
- **CSS 变量命名规范**：`--t-{category}-{variant}`（`t` = theme），例如 `--t-surface-hover`

### R3. 代码质量

- **单一职责**：每个组件文件不超过 300 行，超出则拆分
- **Props 类型明确**：所有组件 Props 必须有 TypeScript interface，导出以便测试
- **自定义 Hook 封装副作用**：useEffect / 事件监听 / IPC 通信统一放入 hooks，组件只关注渲染
- **常量提取**：魔法数字（动画时长、尺寸阈值）提取为命名常量或 CSS 变量
- **注释克制**：只在非直觉逻辑处加注释，不注释显而易见的代码

### R4. 视觉还原流程（每个组件）

```
1. 读取 Pencil 设计帧 → batch_get 获取精确数值
2. 编写组件代码
3. npm run electron:dev 启动
4. Chrome MCP 截图对比
5. 调整直到匹配
6. 动画验证（交互规范帧的 timing/easing）
```

### R5. 动画专项验证（高风险区域）

动画是最容易出问题的部分，常见坑：

**常见动画失效原因 & 防御措施**：

| 坑 | 原因 | 防御 |
|----|------|------|
| Tailwind animation 类加了但不动 | keyframes 未在 tailwind.config.js 注册，或 `animation` 名与 `keyframes` 名不匹配 | 写完配置立即用 DevTools 检查 computed animation 属性 |
| CSS transition 不生效 | 元素初始渲染就是目标状态，没有触发 reflow 的中间态 | 用 `requestAnimationFrame` 或 `setTimeout(0)` 延迟添加目标类 |
| 动画只播放一次后不再触发 | React re-render 没有卸载/重挂载元素，CSS animation 不会重放 | 用 `key` 属性强制 remount，或动态移除/添加 animation 类 |
| `var()` 在 animation 中不生效 | Tailwind 的 animation shorthand 在某些浏览器下不解析 `var()` 作为 duration | 在 keyframes 中避免用变量做 timing，timing 放在 `animation` shorthand 或 `transition` 属性上 |
| 侧边栏展开/收起卡顿 | `width` transition 触发 layout thrashing | 确保 transition 元素有 `will-change: width` 或 `contain: layout` |
| stagger 动画不交错 | `--stagger` CSS 变量未通过 `style` prop 设置到每个列表项 | 渲染列表时 `style={{ '--stagger': index } as React.CSSProperties}` |
| opacity transition 与 React 条件渲染冲突 | `{show && <div>}` 直接增删 DOM，跳过 exit 动画 | 用 state 控制 class 而非条件渲染，或保留 DOM + `pointer-events-none` |

**每个动画组件的验证清单**：
1. DevTools → Elements → 选中元素 → Computed → 确认 `animation` 或 `transition` 属性值正确
2. DevTools → Performance → 录制动画 → 确认帧率 ≥ 30fps，无 layout jank
3. 用 Chrome MCP `mcp__claude-in-chrome__computer` 的 `screenshot` 在动画前/中/后各截一帧，确认状态变化
4. 对照 Pencil 交互规范帧 `46skL` 中的具体数值（duration、easing、transform）

### R6. 功能测试覆盖

每个 Phase 完成后必须验证：

- **编译检查**：`npm run build` 零错误
- **Lint 检查**：`npm run lint` 零 warning
- **业务逻辑回归测试**（使用 `npm run electron:dev` + Chrome MCP 操作）：
  - Cowork：新建会话 → 发送消息 → 接收流式回复 → 工具权限弹窗审批/拒绝 → 停止会话
  - 会话管理：重命名、置顶、删除、切换会话、搜索历史
  - 视图切换：cowork ↔ skills ↔ scheduledTasks
  - Settings：打开/关闭、切换 tab、保存配置
  - 全局快捷键：Cmd+K（新建）、Cmd+'（搜索）、Cmd+,（设置）
  - Toast 通知正常弹出和消失
  - 文件拖放附件
  - 模型选择器正常工作
  - 技能选择/管理正常
  - 定时任务创建/启停/查看运行记录
  - 窗口标题栏（Windows 最小化/最大化/关闭）

---

## 保留 vs 删除

### 保留（业务逻辑，一行不动）
```
src/renderer/services/*            # 所有服务（仅 theme.ts 改内部实现，接口不变）
src/renderer/store/*               # Redux store + 所有 slices
src/renderer/types/*               # 所有类型定义
src/renderer/config.ts             # AppConfig 类型 + defaultConfig
src/renderer/main.tsx              # React 入口（微调 import 路径）
src/main/*                         # 整个主进程
```

### 删除（全部 UI 层）
```
src/renderer/index.css             # 全部 CSS
src/renderer/App.tsx               # 根组件
src/renderer/components/**/*       # 所有组件（37+ 文件）
tailwind.config.js                 # 旧配置
postcss.config.js                  # 旧配置
```

### 旧代码参考（只读）
```
src/renderer-bak/                  # 完整的旧 renderer 备份
```
当功能逻辑不确定时，**必须**对照 `src/renderer-bak/` 中对应文件的实现，确保：
- 事件监听的注册/注销配对完整
- IPC channel 名称和参数格式一致
- Redux dispatch 的 action 类型和 payload 结构不变
- CustomEvent 的 event name 和 detail 格式不变
- 异步流程（Promise 链、cleanup 函数）的执行顺序一致

---

## Phase 1: 基础设施搭建

### 1.1 新 Tailwind + PostCSS 配置

**新建**: `tailwind.config.js`

```js
module.exports = {
  content: ['./src/renderer/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base: 'var(--t-bg)',
        sidebar: 'var(--t-sidebar)',
        surface: {
          DEFAULT: 'var(--t-surface)',
          hover: 'var(--t-surface-hover)',
          muted: 'var(--t-surface-muted)',
          elevated: 'var(--t-surface-elevated)',
          inset: 'var(--t-surface-inset)',
        },
        border: {
          DEFAULT: 'var(--t-border)',
          elevated: 'var(--t-border-elevated)',
        },
        content: {
          DEFAULT: 'var(--t-text)',
          secondary: 'var(--t-text-secondary)',
          tertiary: 'var(--t-text-tertiary)',
        },
        accent: {
          DEFAULT: 'var(--t-accent)',
          hover: 'var(--t-accent-hover)',
          light: 'var(--t-accent-light)',
          bg: 'var(--t-accent-bg)',
          border: 'var(--t-accent-border)',
        },
        danger: 'var(--t-danger)',
        success: 'var(--t-success)',
        warning: 'var(--t-warning)',
      },
      boxShadow: {
        subtle: 'var(--t-shadow-subtle)',
        card: 'var(--t-shadow-card)',
        elevated: 'var(--t-shadow-elevated)',
        modal: 'var(--t-shadow-modal)',
        popover: 'var(--t-shadow-popover)',
      },
      animation: {
        'popover-in': 'popover-in 150ms var(--ease-spring)',
        'popover-out': 'popover-out 100ms var(--ease-exit)',
        'modal-in': 'modal-in 250ms var(--ease-spring)',
        'modal-out': 'modal-out 200ms var(--ease-exit)',
        'toast-in': 'toast-in 300ms var(--ease-spring)',
        'toast-out': 'toast-out 200ms var(--ease-exit)',
        'list-item': 'list-item 250ms var(--ease-spring) calc(var(--stagger, 0) * 30ms)',
      },
      keyframes: { /* 对应每个动画的 from/to */ },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['SF Mono', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
```

**新建**: `postcss.config.js`
```js
module.exports = { plugins: { tailwindcss: {}, autoprefixer: {} } };
```

### 1.2 主题 CSS 变量

**新建**: `src/renderer/styles/themes/tahoe.css`

```css
[data-theme="tahoe"] {
  --t-bg: #0F1117;
  --t-sidebar: #161822;
  --t-surface: #1C1E2C;
  --t-surface-hover: #242830;
  --t-surface-muted: #151820;
  --t-surface-elevated: #232536;
  --t-surface-inset: #0C0E14;
  --t-border: #2A2C40;
  --t-border-elevated: #33354C;
  --t-text: #EAEAF0;
  --t-text-secondary: #8E90A6;
  --t-text-tertiary: #5C5E76;
  --t-accent: #7C6EF6;
  --t-accent-hover: #6B5DD8;
  --t-accent-light: #9D92FA;
  --t-accent-bg: rgba(124, 110, 246, 0.08);
  --t-accent-border: rgba(124, 110, 246, 0.25);
  --t-danger: #F06060;
  --t-success: #28C840;
  --t-warning: #FFBD2E;
  --t-shadow-subtle: 0 1px 3px rgba(0,0,0,0.3);
  --t-shadow-card: 0 2px 8px rgba(0,0,0,0.3);
  --t-shadow-elevated: 0 4px 16px rgba(0,0,0,0.4);
  --t-shadow-modal: 0 8px 32px rgba(0,0,0,0.5);
  --t-shadow-popover: 0 4px 20px rgba(0,0,0,0.5);
  color-scheme: dark;
}
```

### 1.3 全局 CSS

**新建**: `src/renderer/index.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
@import './styles/themes/tahoe.css';

:root {
  --t-micro: 80ms;
  --t-fast: 150ms;
  --t-normal: 250ms;
  --t-slow: 400ms;
  --ease-spring: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
}

/* 交互基础层 */
button, a, [role='button'], [role='tab'] {
  transition-property: color, background-color, border-color, box-shadow, opacity, transform;
  transition-duration: var(--t-fast);
  transition-timing-function: var(--ease-spring);
}
button:active:not(:disabled) { transform: scale(0.97); }

/* Electron 窗口拖拽 */
.draggable { -webkit-app-region: drag; }
.non-draggable { -webkit-app-region: no-drag; }

/* 无障碍（唯一允许 !important 的场景） */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

### 1.4 适配 theme.ts

**修改**: `src/renderer/services/theme.ts`（仅改内部实现，公开接口不变）

```ts
// 旧: document.documentElement.classList.add('dark') + inline style
// 新: document.documentElement.setAttribute('data-theme', 'tahoe')
```

### 1.5 Phase 1 验证

- `npm run build` 编译通过
- 应用启动后 `<html data-theme="tahoe">` 正确设置
- 打开 DevTools 确认 CSS 变量可用：`getComputedStyle(document.documentElement).getPropertyValue('--t-bg')` 返回 `#0F1117`
- **动画 token 验证**：在 DevTools Console 跑：
  ```js
  getComputedStyle(document.documentElement).getPropertyValue('--ease-spring')
  // 应返回 "cubic-bezier(0.22, 1, 0.36, 1)"
  ```
- **keyframes 注册验证**：创建临时测试元素添加 `animate-popover-in` 类，确认 DevTools Computed 中 `animation` 属性非 `none`

---

## Phase 2: 核心骨架

### 2.1 App.tsx（全新，~120 行）

```
App
├── useAppInit()         → 初始化
├── useToast()           → 通知
├── useAppUpdate()       → 更新检查
├── useGlobalShortcuts() → 快捷键 + IPC
│
├── [未初始化] → LoadingScreen
├── [初始化失败] → ErrorScreen
└── [正常]
    ├── Toast
    ├── Sidebar
    ├── MainContent (视图切换)
    ├── Settings (modal)
    ├── AppUpdateModal
    └── PermissionOverlay
```

### 2.2 自定义 Hooks

| Hook | 文件 | 职责 |
|------|------|------|
| `useAppInit` | `hooks/useAppInit.ts` | config → theme → i18n → API → models → scheduledTask |
| `useToast` | `hooks/useToast.ts` | toast state + CustomEvent + 定时清除 |
| `useAppUpdate` | `hooks/useAppUpdate.ts` | 版本检查 + 轮询 + 确认 |
| `useGlobalShortcuts` | `hooks/useGlobalShortcuts.ts` | Cmd+K/'/,  + IPC 事件 |

> 逻辑 100% 从旧 App.tsx 搬迁，不改业务行为。

### 2.3 布局组件

| 组件 | 文件 |
|------|------|
| LoadingScreen | `shared/LoadingScreen.tsx` |
| ErrorScreen | `shared/ErrorScreen.tsx` |
| PermissionOverlay | `cowork/PermissionOverlay.tsx` |

### 2.4 Phase 2 验证

- 应用启动 → LoadingScreen → 初始化完成 → 显示主布局（空白区域 OK）
- Toast hook 工作（可手动触发测试）
- 快捷键响应（Cmd+K, Cmd+,）
- 网络状态监听正常

---

## Phase 3: Sidebar

**新建**: `src/renderer/components/sidebar/`

按 Tahoe 设计稿（帧 `oTKlg` 的 Sidebar 部分 + 帧 `nj4g2`）：

```
<aside>  (w-60, bg-sidebar, border-r border-border, padding 0 12 12 12)
  Traffic Light Area     (macOS only, h-[52px], px-2)
  Action Buttons         (新建 fill + 搜索 36×36)
  Nav Section            (定时任务 + 技能, gap-0.5)
  Divider                (h-px, bg-border)
  "历史记录" Label        (11px, text-content-tertiary, tracking-[0.5px])
  Session List           (flex-1, overflow-y-auto, gap-px)
  Divider                (h-px, bg-border)
  Settings Button        (h-9, icon + text)
</aside>
```

**子组件**: `NavItem.tsx`, `SessionItem.tsx`, `SessionList.tsx`, `SearchModal.tsx`

**动画**（严格匹配交互规范帧 `46skL`）：
- 展开: width 0→240px, 320ms spring; content opacity delay 100ms; stagger 30ms
- 收起: content opacity 150ms; width delay 50ms, 280ms ease-out
- 导航项: bg-color 200ms spring; active indicator width 0→3px

**业务接口**（不变）：
`coworkService.loadSession`, `deleteSession`, `setSessionPinned`, `renameSession`
Redux: `state.cowork.sessions`, `state.cowork.currentSessionId`

### Phase 3 验证

- Pencil 截图 vs 实际截图对比：sidebar 布局、色值、间距
- **动画专项**：
  - 侧边栏展开：DevTools Performance 录制 → 确认 duration ~320ms、无 layout jank
  - 侧边栏收起：确认 content fade-out 先于 width 收缩、duration ~280ms
  - 列表 stagger：确认各项延迟递增（30ms × index），DevTools 检查 `--stagger` 变量
  - 导航项 hover/active：确认 bg-color transition 生效、active indicator 宽度动画
  - **对照 `src/renderer-bak/components/Sidebar.tsx` 确认业务逻辑完整**
- 会话列表: 选中、hover、右键菜单、重命名、删除确认
- 搜索弹窗 Cmd+' 打开/关闭

---

## Phase 4: Cowork 主界面

### 4.1 CoworkView

Welcome 态（帧 `nj4g2`）：
```
居中布局 → accent icon → "开始协作" → 描述 → PromptInput(large) → QuickActionCards
```

Session 态（帧 `oTKlg`）：
```
SessionHeader → MessageThread(flex-1, scroll) → PromptInput
```

### 4.2 Session 子组件

| 组件 | 文件 | 最大行数 |
|------|------|---------|
| SessionHeader | `cowork/SessionHeader.tsx` | ~150 |
| MessageThread | `cowork/MessageThread.tsx` | ~200 |
| UserMessage | `cowork/UserMessage.tsx` | ~100 |
| AssistantTurn | `cowork/AssistantTurn.tsx` | ~200 |
| ToolCallGroup | `cowork/ToolCallGroup.tsx` | ~150 |
| ThinkingBlock | `cowork/ThinkingBlock.tsx` | ~100 |
| PromptInput | `cowork/PromptInput.tsx` | ~250 |

### 4.3 MarkdownContent

复用旧渲染逻辑（react-markdown + remark-gfm + rehype-katex + 代码高亮），全新样式。

### Phase 4 验证

- Welcome 页面 vs Pencil `nj4g2` 帧对比
- Session 页面 vs Pencil `oTKlg` 帧对比
- **完整流程**：新建会话 → 输入 → 发送 → 流式回复 → 工具调用展示 → 权限弹窗 → 停止
- 自动滚动行为：流式回复时跟随，用户上滚时暂停
- 文件拖拽附件
- 模型选择器 popover（vs 设计稿 Model Popover）
- 技能选择 popover（vs 设计稿 Skill Popover）
- 会话导出图片功能
- **动画专项**：
  - popover-in/out：模型选择器和技能选择器的弹出/收起动画 timing 正确
  - list-stagger：消息列表加载时的交错进入动画
  - ToolCallGroup 折叠/展开 transition
  - ThinkingBlock 折叠/展开 transition
- **对照 `src/renderer-bak/` 确认功能逻辑**：
  - `renderer-bak/components/cowork/CoworkSessionDetail.tsx` — 消息渲染、流式更新、自动滚动、导出逻辑
  - `renderer-bak/components/cowork/CoworkPromptInput.tsx` — 输入、附件、发送逻辑
  - `renderer-bak/components/cowork/CoworkPermissionModal.tsx` — 权限处理逻辑
  - `renderer-bak/components/cowork/CoworkView.tsx` — 视图切换、会话初始化逻辑

---

## Phase 5: 弹窗与通用组件

> **进度**: Settings 外壳 + General/Model(简化)/Shortcuts/About 已完成。Toast/PermissionModal/PermissionOverlay/SkillsView/ScheduledTasksView 已完成。
> **缺失**: 下面列出的 Phase 5B 项目全部需要补全。

### 5.1 Settings（帧 `q63Ey`）— 已完成基础框架

已有: Settings.tsx 外壳 + SettingsGeneral + SettingsModel(简化) + SettingsShortcuts + About

### 5.1B Settings 缺失功能补全（CRITICAL）

#### 5.1B-1 SettingsModel 完整重写
当前 SettingsModel 只有基本的 provider 切换 + API key + 模型列表。缺失:

**必须补全**:
- [ ] **10 provider 完整元数据**（icon SVG + label），对照 `renderer-bak/Settings.tsx:98-225`
- [ ] **双面板布局**（左 40% provider 列表 + 右 60% 详情），对照 `renderer-bak/Settings.tsx:1863-2132`
- [ ] **Provider 启用/禁用智能开关**（无 API key 时禁止启用），对照 `renderer-bak/Settings.tsx:815-832`
- [ ] **API Format 选择器**（Anthropic/OpenAI 切换），对照 `renderer-bak/Settings.tsx:194-211, 2000-2038`
- [ ] **Test Connection 按钮**（API 连通性测试），对照 `renderer-bak/Settings.tsx:1047-1134`
- [ ] **高级模型 CRUD 弹窗**（添加/编辑/删除模型，表单验证），对照 `renderer-bak/Settings.tsx:945-1045, 2277-2380`
- [ ] **Provider 导入/导出**（AES-GCM 加密），对照 `renderer-bak/Settings.tsx:1174-1404`
  - 依赖: `services/encryption.ts` (decryptSecret, encryptWithPassword, decryptWithPassword)
  - 依赖: `constants/app.ts` (APP_ID, EXPORT_FORMAT_TYPE, EXPORT_PASSWORD)

#### 5.1B-2 新增 Cowork Sandbox tab
完全缺失，需从零创建 `SettingsCoworkSandbox.tsx`，对照 `renderer-bak/Settings.tsx:1625-1725`:
- [ ] 执行模式选择（local/sandbox）
- [ ] 沙箱状态检测和显示
- [ ] 沙箱下载进度条
- [ ] 安装沙箱按钮
- IPC: `coworkService.getSandboxStatus()`, `coworkService.installSandbox()`, `coworkService.onSandboxDownloadProgress()`

#### 5.1B-3 新增 Cowork Memory tab
完全缺失，需从零创建 `SettingsCoworkMemory.tsx`，对照 `renderer-bak/Settings.tsx:1727-1860, 2382-2432`:
- [ ] Memory 启用/禁用开关
- [ ] LLM Judge 启用/禁用
- [ ] Memory 条目列表（搜索、分页）
- [ ] Memory 条目 CRUD（创建/编辑弹窗、删除确认）
- [ ] Memory 统计信息
- IPC: `coworkService.listMemoryEntries()`, `coworkService.getMemoryStats()`, `coworkService.createMemoryEntry()`, `coworkService.updateMemoryEntry()`, `coworkService.deleteMemoryEntry()`

#### 5.1B-4 新增 IM tab
完全缺失，需从零创建 `SettingsIM.tsx`，对照 `renderer-bak/components/im/IMSettings.tsx`:
- [ ] DingTalk/Feishu/Telegram/Discord 网关配置
- [ ] 启停控制
- [ ] 连接状态显示
- IPC: `imService.updateConfig()`, `imService.startGateway()`, `imService.stopGateway()`, `imService.testGateway()`

#### 5.1B-5 新增 Email tab
完全缺失，需从零创建 `SettingsEmail.tsx`，对照 `renderer-bak/components/skills/EmailSkillConfig.tsx`:
- [ ] Email 技能 SMTP 配置
- [ ] 连接测试

#### 5.1B-6 Settings.tsx 外壳更新
- [ ] 添加 5 个新 tab 到 TAB_ITEMS（coworkSandbox, coworkMemory, im, email）
- [ ] 渲染对应 tab 内容
- [ ] 保存逻辑补全（sandbox + memory 配置保存已有，需确认 IM/email）

### 5.2 通用 UI（帧 `wO0I9`）

| 组件 | 设计稿参考 |
|------|-----------|
| Toast | 3 变体 (success/error/warning), toast-in/out 动画 |
| Modal | 圆角 14px, shadow-modal, modal-in/out |
| Popover | bg-surface-elevated, border-elevated, popover-in/out |
| ContextMenu | 圆角 8px, shadow-popover, 分隔线 + danger 项 |
| Tooltip | 小圆角, arrow, 200ms delay |
| SearchModal | 帧 `YbmkG`, 圆角 16px, shadow-modal |

### 5.3 其他视图

| 视图 | 设计稿参考 |
|------|-----------|
| SkillsView + SkillsManager | 帧 `yHXKQ` |
| ScheduledTasksView | 帧 `P84H1` |
| IMSettings | Settings 内嵌 |
| WindowTitleBar | Windows 专用 |

### 5.4 权限组件

PermissionOverlay → PermissionModal / QuestionWizard

### Phase 5 验证

- Settings 各 tab 截图对比帧 `q63Ey`
- **动画专项**：
  - Toast: toast-in (translateY + opacity, 300ms spring) → 4s 停留 → toast-out (200ms ease-out)
  - Modal: modal-in (scale + opacity + translateY, 250ms spring) → modal-out (200ms ease-out)
  - SearchModal: 同 modal 动画
  - ContextMenu: popover-in/out (scale + opacity + translateY)
  - Tooltip: 200ms delay → 150ms spring fade-in → 100ms fade-out
  - Settings tab 切换: content fade-in (opacity + translateY, 200ms spring)
- Context Menu 在会话项上 hover/右键正确
- Popover（模型/技能）对比设计稿
- SkillsView 对比帧 `yHXKQ`
- ScheduledTasks 对比帧 `P84H1`
- 搜索交互对比帧 `YbmkG`
- **对照 `src/renderer-bak/` 确认功能逻辑**：
  - `renderer-bak/components/Settings.tsx` — 配置保存、provider 模型刷新
  - `renderer-bak/components/skills/SkillsView.tsx` — 技能 CRUD 操作
  - `renderer-bak/components/scheduledTasks/` — 任务创建/启停/运行记录

---

## Phase 6: 收尾 + 测试

### 6.1 代码清洁度验证

```bash
grep -r "claude-" src/renderer/          # → 零匹配（排除 config.ts 模型名）
grep -r "dark:" src/renderer/components/ # → 零匹配
grep -rn "!important" src/renderer/      # → 仅 prefers-reduced-motion 处
```

### 6.2 全量功能回归测试

使用 Chrome MCP 自动化操作 + 截图：

| 功能 | 验证项 |
|------|--------|
| Cowork 新建 | 空会话 → 输入 → 发送 → 回复渲染正确 |
| Cowork 流式 | 流式回复逐字显示 + 自动滚动 |
| 工具权限 | PermissionModal 弹出 → 审批/拒绝 → 结果正确 |
| 多问题向导 | QuestionWizard 多步骤正常 |
| 会话管理 | 列表展示、选中切换、重命名、置顶、删除 |
| 搜索 | Cmd+' 弹窗、输入过滤、选中跳转 |
| 技能 | 启用/禁用、popover 选择、管理页面 |
| 定时任务 | 列表、创建、启停、运行记录、跳转会话 |
| Settings | 4 tab 切换、保存配置、主题切换、语言切换 |
| 快捷键 | Cmd+K / Cmd+' / Cmd+, |
| 文件操作 | 拖拽附件、目录选择 |
| 窗口 | 侧边栏折叠/展开、Windows 标题栏 |
| 更新 | Badge 显示、Modal 确认 |
| Toast | 各类通知弹出/消失 |

### 6.3 视觉一致性终审

对每个设计帧截取 Pencil 图和实际应用图，逐一对比：

| 帧 ID | 名称 | 验证内容 |
|--------|------|----------|
| `nj4g2` | Welcome | 欢迎页面、输入框、快速操作 |
| `oTKlg` | Main Screen | 对话页面、sidebar、消息、popover |
| `q63Ey` | Settings Modal | 设置弹窗 4 tab |
| `P84H1` | Scheduled Tasks | 定时任务列表 |
| `yHXKQ` | 技能管理 | 技能卡片、导入弹窗 |
| `YbmkG` | 搜索交互 | 搜索弹窗、结果列表 |
| `wO0I9` | UI Components | Toast、Tooltip、Popover、Context Menu |
| `46skL` | 交互动画规范 | timing、easing、transform 全部对照 |

---

## 新目录结构

```
src/renderer/
├── main.tsx                          # React 入口（保留）
├── config.ts                         # AppConfig（保留）
├── index.css                         # 全新
├── App.tsx                           # 全新 ~120 行
│
├── hooks/
│   ├── useAppInit.ts
│   ├── useAppUpdate.ts
│   ├── useGlobalShortcuts.ts
│   └── useToast.ts
│
├── styles/
│   └── themes/
│       └── tahoe.css
│
├── components/
│   ├── sidebar/
│   │   ├── Sidebar.tsx
│   │   ├── NavItem.tsx
│   │   ├── SessionList.tsx
│   │   ├── SessionItem.tsx
│   │   └── SearchModal.tsx
│   ├── cowork/
│   │   ├── CoworkView.tsx
│   │   ├── SessionHeader.tsx
│   │   ├── MessageThread.tsx
│   │   ├── UserMessage.tsx
│   │   ├── AssistantTurn.tsx
│   │   ├── ToolCallGroup.tsx
│   │   ├── ThinkingBlock.tsx
│   │   ├── PromptInput.tsx
│   │   ├── PermissionOverlay.tsx
│   │   ├── PermissionModal.tsx
│   │   └── QuestionWizard.tsx
│   ├── settings/
│   │   ├── Settings.tsx
│   │   ├── SettingsGeneral.tsx
│   │   ├── SettingsModel.tsx
│   │   ├── SettingsShortcuts.tsx
│   │   └── SettingsAbout.tsx
│   ├── skills/
│   │   ├── SkillsView.tsx
│   │   └── SkillsManager.tsx
│   ├── scheduledTasks/
│   │   ├── ScheduledTasksView.tsx
│   │   └── ScheduledTaskDetail.tsx
│   ├── shared/
│   │   ├── Toast.tsx
│   │   ├── Modal.tsx
│   │   ├── Popover.tsx
│   │   ├── ContextMenu.tsx
│   │   ├── Tooltip.tsx
│   │   ├── ModelSelector.tsx
│   │   ├── SkillsPopover.tsx
│   │   ├── MarkdownContent.tsx
│   │   ├── LoadingScreen.tsx
│   │   └── ErrorScreen.tsx
│   ├── im/
│   │   └── IMSettings.tsx
│   ├── update/
│   │   ├── AppUpdateBadge.tsx
│   │   └── AppUpdateModal.tsx
│   └── window/
│       └── WindowTitleBar.tsx
│
├── services/                         # 保留（仅 theme.ts 改实现）
├── store/                            # 保留
└── types/                            # 保留
```

---

## 执行顺序

```
Phase 1 ✅ → Phase 2 ✅ → Phase 3 ✅ → Phase 4 ⚠️ → Phase 5 ⚠️ → Phase 6 ⏳
 基础设施      骨架+Hooks    Sidebar      Cowork       弹窗+视图     收尾+测试
```

> **当前状态**: Phase 1-3 完成，Phase 4-5 框架完成但有大量功能缺失。
> **详细待办**: 见项目根目录 `UI-REWRITE-TODO.md`

每个 Phase 完成后 `npm run electron:dev` 必须能启动且不报错。
每个组件完成后执行 R4 视觉还原流程 + R5 功能测试。

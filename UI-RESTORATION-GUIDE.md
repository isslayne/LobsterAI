# UI 设计还原验证方法论

本文档记录 LobsterAI UI 重写过程中形成的精细设计还原方法论，适用于所有页面的设计对齐工作。

---

## 核心原则

**不要只靠截图对比，Pencil 节点数据才是精确来源。**

截图用于肉眼初判，`batch_get` 节点数据用于精确还原。

---

## 设计文件

Pencil 设计稿：`/Users/layne/Documents/ai/pencil/lobster-tahoe-theme-v1.0.pen`

---

## 标准还原流程（每个页面）

```
1. get_screenshot(designNodeId)      → 获取设计截图，肉眼初判
2. CDP / Electron MCP 截图           → 获取当前 UI 截图
3. batch_get(designNodeId, depth=4)  → 获取精确节点数据
4. Read 当前组件源码
5. 逐项对比：字重 / 字号 / 间距 / 颜色 / 图标 / 文字 / 顺序
6. Grep 验证所有涉及的 i18n key 是否存在
7. 实施修改
8. CDP 截图验证效果
```

---

## Pencil MCP 节点数据提取

### batch_get 参数

```
batch_get(nodeIds=[nodeId], readDepth=4)  // 大多数组件够用
batch_get(nodeIds=[nodeId], readDepth=5)  // 深层嵌套 icon 时使用
```

### 关键字段含义

| 字段 | 含义 | 换算 |
|------|------|------|
| `fontSize` | 字号（px） | 直接用 `text-[14px]` 或对应 Tailwind class |
| `fontWeight` | 字重 | 600 = `font-semibold`, 500 = `font-medium`, 400 = `font-normal` |
| `fill` | 填充色（hex） | 查 `tahoe.css` 对应 CSS token，或用 `bg-[#xxx]` |
| `gap` | flex 间距（px） | ÷4 得 Tailwind spacing（20px → `gap-5`） |
| `padding` | 内边距 `[top,right,bottom,left]`（px） | 同上 |
| `cornerRadius` | 圆角（px） | 12 = `rounded-xl`, 8 = `rounded-lg`, 6 = `rounded-md` |
| `height` / `width` | 尺寸（px） | 直接换算（20px → `h-5`, 36px → `w-9`） |
| `iconFontFamily` | 图标库 | `"lucide"` 表示使用 Lucide 图标 |
| `iconFontName` | 图标名 | 如 `"sparkles"`, `"brain"`, `"bot"` |
| `content` | 文本内容 | 与 `i18nService.t()` 显示值对比 |

---

## Lucide 图标获取

设计稿节点包含 `iconFontFamily: "lucide"` + `iconFontName: "xxx"` 时：

1. 从 GitHub 获取精确 SVG 路径：
   ```
   WebFetch: https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/{iconName}.svg
   ```

2. 内联 SVG 标准格式（**不安装 lucide-react 库**）：
   ```tsx
   <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
     stroke="currentColor" strokeWidth="2"
     strokeLinecap="round" strokeLinejoin="round">
     {/* 粘贴从 GitHub raw 获取的精确 path/circle/rect 元素 */}
   </svg>
   ```

---

## i18n 防坑规则

`i18nService.t(key)` 当 key **不存在**时，返回 **key 名本身**（truthy 字符串）。

```tsx
// ❌ 错误：fallback 永远不会触发
{i18nService.t('someKey') || '默认文字'}

// ✅ 正确：先 Grep 验证 key 存在，再直接使用
{i18nService.t('someKey')}
```

**验证步骤**：
```bash
# 确认 key 在 zh section 存在
Grep pattern="someKey:" path="src/renderer/services/i18n.ts"
```

缺失的 key 必须**同时**在 `zh` 和 `en` section 添加。

---

## CDP 截图验证

Electron Dev Server 在 `localhost:5175`，CDP 端口 `9223`。

```js
// 核心流程（完整脚本参考 /tmp/cdp_*.mjs）
const res = await fetch('http://localhost:9223/json');
const targets = await res.json();
const page = targets.find(t => t.url.includes('localhost:5175'));
const ws = new WebSocket(page.webSocketDebuggerUrl);

// 1. 点击目标 tab
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate',
  params: { expression: `document.querySelector('button[...])').click()` }
}));

// 2. 截图
ws.send(JSON.stringify({ id: 2, method: 'Page.captureScreenshot',
  params: { format: 'jpeg', quality: 80 }
}));
// result.data 是 base64 JPEG
```

---

## 常见差异类型检查表

| 类型 | 错误表现 | 正确做法 |
|------|---------|---------|
| **字重** | `font-medium` 看起来偏细 | `batch_get` 看 `fontWeight`：600 → `font-semibold` |
| **间距** | 区块间距过大/过小 | `gap/padding` 值 ÷4 换算，`space-y-8` → `space-y-5` |
| **图标** | 图标形状不对 | 用 `batch_get` 查 `iconFontName`，不能靠肉眼猜 |
| **分割线** | 缺少分隔 | 节点 `height:1, fill:#2A2E3E` → `<div className="border-t border-border" />` |
| **Toggle 尺寸** | 开关太大 | 节点 `w:36,h:20` → `h-5 w-9`，knob offset `x:18` → `translate-x-[18px]` |
| **Tab 顺序** | 侧边栏顺序错误 | `batch_get` 侧边栏节点，按 `children` 数组顺序排列 |
| **i18n 文本** | 显示 key 名或错误文字 | 对比节点 `content` 与 `i18nService.t()` 显示值，补全缺失 key |
| **圆角** | 圆角偏大/偏小 | `cornerRadius` 值直接查表换算 |
| **主题色** | 颜色不对 | 查 `src/renderer/styles/themes/tahoe.css` 找对应 CSS token |

---

## Settings 页面设计帧 ID

| 页面 | Node ID | 组件文件 |
|------|---------|---------|
| 通用（完整版） | `Rd1zJ` | `SettingsGeneral.tsx` |
| 模型 | `P9sG0` | `SettingsModel.tsx` |
| 快捷键 | `SGyEW` | `SettingsShortcuts.tsx` |
| IM 钉钉 | `14GGT` | `SettingsIM.tsx` |
| IM 飞书 | `nesOd` | `SettingsIM.tsx` |
| IM Telegram | `RBIgN` | `SettingsIM.tsx` |
| IM Discord | `PZB4e` | `SettingsIM.tsx` |
| 邮箱 | `BxgfA` | `SettingsEmail.tsx`（待确认） |
| 记忆 | `d3E4i` | `SettingsCoworkMemory.tsx` |
| 沙箱 | `ntR9S` | `SettingsCoworkSandbox.tsx` |
| 关于 | `BFNwK` | `SettingsAbout.tsx` |

---

## Tailwind spacing 快速换算

| 设计值（px） | Tailwind class |
|------------|---------------|
| 4 | `*-1` |
| 8 | `*-2` |
| 12 | `*-3` |
| 16 | `*-4` |
| 20 | `*-5` |
| 24 | `*-6` |
| 32 | `*-8` |
| 36 | `*-9` |
| 40 | `*-10` |

（`*` = `p`, `m`, `gap`, `space`, `w`, `h` 等前缀）

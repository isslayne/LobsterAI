# TTFT 优化：持久化子进程复用

> 持续跟踪 Cowork 会话首 token 响应延迟（Time To First Token）的优化。

---

## 问题描述

已有会话中发送消息，用户感知到的首 token 延迟（TTFT）为 **7.3-9.2 秒**，而同一 API 被其他工具直接调用仅需 2-3 秒。

## 根因分析

### 诊断数据

通过在 `coworkRunner.ts` 中添加 5 段 TTFT 埋点（envSetup / sdkLoad / queryInit / sinceQueryInit / first text stream_event），实测数据如下：

| 阶段 | 耗时 | 说明 |
|------|------|------|
| envSetup（代理解析+环境变量） | 2-3ms | 已有缓存优化（Fix 2: 5 分钟 TTL） |
| sdkLoad（动态加载 SDK） | 0-30ms | 已有缓存 |
| queryInit（调用 `query()` 启动） | 3-9ms | 极快 |
| fork + CLI 启动 → system/init 事件 | ~850ms | 子进程 fork + 加载 11MB `cli.js` |
| 读会话历史 + API 请求 → first text | 6500-8400ms | **主要瓶颈** |
| **端到端 TTFT** | **7300-9200ms** | |

### 瓶颈定位

Claude Agent SDK V1 的 `query()` 方法每次调用时：

1. **fork 新的 Node.js 子进程** — 通过 `ProcessTransport` 调用 `child_process.fork()`
2. **加载 11MB cli.js** — V8 解析+编译开销
3. **读取完整会话历史** — 通过 `resume` 参数传入 `claudeSessionId`，子进程从本地存储加载历史
4. **发起 API 请求** — 带完整上下文的 Anthropic API 调用

其中步骤 1-3 在每轮对话都重复执行，累计开销约 4-5 秒。对比直接调 API 的 2-3 秒，这 4-5 秒完全是 SDK 进程管理的额外开销。

## 解决方案：V1 Stream Input 模式

### 关键发现

V1 SDK 的 `query()` 函数（sdk.mjs:21395-21453）已支持 **async iterable** 作为 `prompt` 参数：

```javascript
// sdk.mjs 核心逻辑
const isSingleUserTurn = typeof prompt === "string";
// ...
if (typeof prompt === "string") {
  transport.write(jsonStringify({ type: "user", ... }));
} else {
  queryInstance.streamInput(prompt);  // async iterable 模式
}
```

当 `prompt` 不是 string 时，SDK 调用 `queryInstance.streamInput(prompt)`，该方法：
- 迭代 async iterable，将每条消息写入子进程 stdin
- iterable 未关闭时，子进程保持存活
- 与 V2 SDK 的 `SessionImpl` 内部机制完全相同

**关键优势**：保留了 V1 的完整选项（`cwd`、`systemPrompt`、`mcpServers`、`includePartialMessages`、`canUseTool`、`stderr` 等），而 V2 SDK（v0.2.12 和 v0.2.68）仍缺少这些关键参数。

### 架构设计

```
┌─ runClaudeCodeLocal() ─── 薄分发器 ──────────────────────────┐
│                                                                │
│  config.persistentProcess = true?                              │
│  ├── YES + 有 inputQueue → sendToExistingProcess()  ← 后续轮  │
│  ├── YES + 无 inputQueue → initPersistentProcess()  ← 首轮    │
│  └── NO                  → runClaudeCodeLocalClassic() ← 旧模式│
└────────────────────────────────────────────────────────────────┘
```

#### AsyncQueue\<T\>

一个简单的异步队列，实现 `AsyncIterable<T>` 接口，用于向 SDK 持续喂消息：

```typescript
class AsyncQueue<T> implements AsyncIterable<T> {
  enqueue(item: T): void   // 入队消息，唤醒等待中的迭代器
  close(): void            // 关闭队列，迭代器结束 → SDK 关闭子进程 stdin
  get closed(): boolean
  [Symbol.asyncIterator]() // 返回异步迭代器
}
```

#### 核心方法

| 方法 | 职责 |
|------|------|
| `initPersistentProcess()` | 首轮：构建 options、创建 AsyncQueue、enqueue 首条消息、调用 `query({ prompt: queue })`、存储 iterator |
| `sendToExistingProcess()` | 后续轮：enqueue 消息到现有队列，消费事件至 `result` |
| `consumePersistentEvents()` | 从 iterator 读取事件，调用 `handleClaudeEvent()`，遇到 `result` 事件暂停（返回 true=进程存活） |
| `cleanupPersistentProcess()` | close queue、清空 inputQueue/queryIterator |
| `runClaudeCodeLocalClassic()` | 旧模式：原 `runClaudeCodeLocal()` 逻辑 100% 提取，零改动 |

#### User Message 格式（SDK stream input 期望）

```json
{
  "type": "user",
  "session_id": "",
  "message": { "role": "user", "content": [{ "type": "text", "text": "..." }] },
  "parent_tool_use_id": null
}
```

#### 配置开关

`CoworkConfig.persistentProcess: boolean`（默认 `true`），存储在 SQLite `cowork_config` 表中。设为 `false` 即切回旧模式，每轮 fork 新进程。

### 生命周期

```
startSession()
  └─ initPersistentProcess()
       ├─ 创建 AsyncQueue
       ├─ enqueue 首条消息
       ├─ query({ prompt: queue, options })  → fork 子进程
       ├─ 获取 async iterator
       ├─ consumePersistentEvents() → 处理首轮事件至 result
       └─ 保持 activeSession 在 activeSessions map 中

continueSession()  (后续轮)
  └─ sendToExistingProcess()
       ├─ enqueue 消息到现有队列
       └─ consumePersistentEvents() → 处理事件至 result

stopSession()
  └─ cleanupPersistentProcess() → close queue
     └─ abort controller → kill 子进程

进程异常退出
  └─ consumePersistentEvents() 返回 false (done=true)
     └─ 清理持久化状态
        └─ 下次 continueSession 自动走 initPersistentProcess 重建
```

## 修改文件

| 文件 | 改动 |
|------|------|
| `src/main/libs/coworkRunner.ts` | AsyncQueue 类、ActiveSession 新增 inputQueue/queryIterator、runClaudeCodeLocal 重构为分发器、新增 5 个方法 |
| `src/main/coworkStore.ts` | CoworkConfig 新增 `persistentProcess: boolean`、getConfig/setConfig 支持 |
| `UI-REWRITE-TODO.md` | TTFT 诊断数据更新、Fix 4 标记完成 |

## 实测结果 (2026-03-05)

### 旧模式（每轮 fork，`persistentProcess: false`）

| 测试 | First text TTFT |
|------|----------------|
| 测试 1 | 9237ms |
| 测试 2 | 7308ms |
| 测试 3 | 7232ms |

### 新模式 — 首轮 (`initPersistentProcess`)

| 测试 | First text TTFT |
|------|----------------|
| 会话 1（冷启动） | 11796ms |
| 会话 2 | 2998ms |
| 会话 3 | 3266ms |

### 新模式 — 后续轮 (`sendToExistingProcess`) 🚀

| 测试 | First event | First text TTFT |
|------|-------------|----------------|
| 第 2 轮 | 6ms | **1177ms** |
| 第 3 轮 | 5ms | **1896ms** |
| 第 4 轮 | 5ms | **1989ms** |
| 第 5 轮 | 5ms | **1779ms** |

**结论**：后续轮 TTFT 从 **7-9s 降至 1.2-2.0s**，提升 **4-7 倍**。

- `First event` 仅 5-6ms — 消息入队即到达子进程 stdin，无需 fork/加载
- `First text` 1.2-2.0s — 纯 Anthropic API 网络延迟

## 修复：systemPrompt 变更检测 (2026-03-05)

### 问题

持久化进程的 `systemPrompt`（包含 skill routing 规则）只在 `initPersistentProcess()` 的 `query()` 调用时传入一次。SDK stream input 协议仅支持 `{ type: "user" }` 消息，不支持运行时更新 systemPrompt。

**影响**：若用户在同一会话中切换了 active skills，新的 routing 规则不会生效。（旧的 fork-per-turn 模式无此问题，因为每轮都重新传入 systemPrompt。）

### 方案：检测变更 → 销毁重建

在 `runClaudeCodeLocal()` 分发器中，对比当前 systemPrompt 与持久化进程初始化时记录的值。若不同，销毁旧进程并自动 fall through 到 `initPersistentProcess()` 重建。代价是这一轮走首轮路径（~3s），但保证了 skill routing 正确性。

### 代码改动

**1. `ActiveSession` 新增字段**：
```typescript
persistentSystemPrompt?: string;  // systemPrompt used when persistent process was initialized
```

**2. `initPersistentProcess()` 记录 systemPrompt**：
```typescript
activeSession.persistentSystemPrompt = systemPrompt;
```

**3. 分发器增加变更检测**（`runClaudeCodeLocal()` 中）：
```typescript
if (config.persistentProcess && activeSession.inputQueue && !activeSession.inputQueue.closed && activeSession.queryIterator) {
  // Detect systemPrompt change (e.g. user switched active skills)
  if (systemPrompt !== activeSession.persistentSystemPrompt) {
    coworkLog('INFO', 'runClaudeCodeLocal', 'systemPrompt changed, rebuilding persistent process', { sessionId });
    this.cleanupPersistentProcess(activeSession);
    // Fall through to initPersistentProcess below
  } else {
    await this.sendToExistingProcess(activeSession, prompt);
    return;
  }
}
```

### 验证方法

1. 新会话发消息 → 正常（`initPersistentProcess`）
2. 同一会话再发消息（不切 skill）→ 走 `sendToExistingProcess`，TTFT ~1-2s
3. 同一会话切换 skill 后发消息 → 日志显示 "systemPrompt changed, rebuilding"，走 `initPersistentProcess`，skill routing 正确生效

```bash
grep "systemPrompt changed" ~/Library/Application\ Support/LobsterAI/logs/cowork.log
```

---

## 修复：空闲后 TTFT 退化诊断 + 死进程自动恢复 (2026-03-05)

### 问题

空闲一段时间后再发消息，TTFT 退化回 7-9s。

### 分析

可能的原因有多个（需日志确认）：

| 假说 | 预期日志表现 |
|------|-------------|
| A. 子进程空闲期间死亡 → fallback 到 initPersistentProcess | First event 出现在 fork+load 后 (~850ms)，日志有 "Process was already dead" |
| B. API 连接过期 → 重新 TLS 握手 | First event ~5ms（进程活着），但 First text 比正常慢 200-500ms |
| C. 对话上下文增长 → API 处理更多 token | 与空闲无关，连续对话后期也慢；First text 随轮数增长 |
| D. CLI 内部空闲后重初始化 | First event 慢（数百ms），但远低于 7-9s |

### 改动

**1. 增强 TTFT 诊断日志**：

- `ActiveSession` 新增 `lastTurnCompletedAt` 字段
- `consumePersistentEvents()` 的 First event 日志增加 `idleDurationMs`（空闲时长）和 `eventType`（首个事件类型）
- `sendToExistingProcess()` 和 `initPersistentProcess()` 完成后记录 `lastTurnCompletedAt`

**2. 死进程自动恢复（安全网）**：

- `consumePersistentEvents()` 返回 `{ processAlive, eventsReceived }` 替代 `boolean`
- `sendToExistingProcess()` 返回 `boolean`：进程已死（`!processAlive && !eventsReceived`）时返回 `false`
- 分发器检测到 `false` → 自动 fall through 到 `initPersistentProcess()` 重试，消息不丢失

### 日志诊断

```bash
# 查看空闲后的 TTFT 数据（包含 idleDurationMs 和 eventType）
grep "First event in turn" ~/Library/Application\ Support/LobsterAI/logs/cowork.log | tail -10

# 查看死进程自动恢复
grep -E "Process was already dead|Persistent process dead" ~/Library/Application\ Support/LobsterAI/logs/cowork.log
```

---

## 修复：systemPrompt 变更检测误触发 (2026-03-05)

### 问题

所有后续轮都走 `initPersistentProcess` 而非 `sendToExistingProcess`，持久化优化完全失效。

### 根因

`composeEffectiveSystemPrompt()` 包含动态内容：
- `buildLocalTimeContextPrompt()` 含 `Current unix timestamp (ms): ${now.getTime()}`（每毫秒变化）
- `buildUserMemoriesXml()`（memory 更新后变化）

导致 `systemPrompt !== activeSession.persistentSystemPrompt` 永远为 true → 每轮都触发 "systemPrompt changed, rebuilding"。

### 修复

- 新增 `baseSystemPrompt` 参数贯穿调用链（startSession → continueSession → runClaudeCode → runClaudeCodeLocal → initPersistentProcess）
- `baseSystemPrompt` 仅包含 skill routing 规则（稳定），不包含时间戳和 memories
- 变更检测改为比较 `baseSystemPrompt`，`effectiveSystemPrompt`（含动态内容）仍传给 SDK `query()` 使用

### 验证结果 (2026-03-05 重启后)

修复生效后不再出现 "systemPrompt changed"，所有后续轮正确走 `sendToExistingProcess`。

空闲后 TTFT 实测数据：

| 空闲时长 | First Event | First Text TTFT | 说明 |
|---------|-------------|-----------------|------|
| 3.5s | 5ms | 1.4s | 快速 |
| 67s | 5ms | 1.7s | 快速 |
| 6.2min | 5ms | 1.5s | 连接仍活 |
| 6.1min | 9ms | 2.9s | 轻微退化 |
| **100min** | **17ms** | **7.0s** | HTTP/2 连接已断 |

**结论**：进程始终存活（first event 5-17ms），长时间空闲后的 TTFT 退化是 CLI 子进程内部的 HTTP/2 连接被 Anthropic 服务端关闭，需重新 DNS + TCP + TLS 握手。此延迟在 Claude Code CLI 内部，无法直接优化。

---

## 后续优化方向

### 已验证
- [x] 新模式后续轮 TTFT 1.2-2.0s
- [x] 会话切换自动 initPersistentProcess
- [x] 流式输出、工具权限审批正常
- [x] 编译通过，无 TypeScript 错误
- [x] systemPrompt 变更检测（切换 skill 自动重建进程）
- [x] systemPrompt 误触发修复（baseSystemPrompt 对比替代 effectiveSystemPrompt）
- [x] 死进程自动恢复（消息不丢失）
- [x] 空闲后 TTFT 诊断日志（idleDurationMs + eventType）
- [x] 空闲后 TTFT 退化根因确认 — CLI 内部 HTTP/2 连接超时

### 待验证
- [ ] 停止会话 → 进程被 kill → 再发消息自动重建
- [ ] 进程崩溃恢复：手动 kill 子进程 → 下次发消息自动重建
- [ ] 旧模式回退测试（`persistentProcess: false`）
- [ ] 模式切换（新→旧→新）无报错

### 潜在优化
- [ ] **首轮 TTFT 优化**：当前首轮仍需 fork + 加载 cli.js（~850ms）+ API 调用。可考虑：
  - 子进程预热（idle 时预 fork 一个进程）
  - SDK 按需加载优化（tree-shaking cli.js 不需要的模块）
- [x] ~~**systemPrompt 变更检测**~~ — 已实现（见上方）
- [ ] **Settings UI 暴露开关**：在 Settings 中添加 `persistentProcess` toggle，方便用户切换
- [ ] **多会话进程池**：当前每个会话独立持久化进程。如果用户频繁切换多个会话，可考虑进程池管理
- [ ] **SDK 升级 0.2.12 → 0.2.69** — 见下方评估

---

## 评估：升级 SDK 0.2.12 → 0.2.69 能否解决空闲后 TTFT 退化 (2026-03-05)

### 架构分析

```
SDK (sdk.mjs)           CLI (cli.js 11MB)           Anthropic API
├─ ProcessTransport     ├─ 解析 stdin 消息            ├─ HTTP/2 服务端
├─ fork() 子进程        ├─ 管理会话上下文              ├─ 空闲 N 分钟后关闭连接
├─ stdin/stdout 通信    └─ HTTP/2 客户端 ← 瓶颈在这   └─
└─ keep_alive 处理
```

HTTP/2 连接超时发生在 CLI 内部（`cli.js`），SDK 层面无法触及。

### 0.2.69 相关改动

| 改善 | 版本 | 与空闲 TTFT 关系 |
|------|------|-----------------|
| 修复长会话 UUID 追踪内存泄漏 | v0.2.51 | 间接：减少内存压力 |
| 修复 JSON 解析缓存无界增长 | v0.2.63+ | 间接：长会话稳定性 |
| 修复 MCP OAuth 监听器泄漏 | v0.2.63+ | 无关 |
| 修复子 agent 消息膨胀 | v0.2.49+ | 间接：减少内存 |
| HTTP/2 连接保活 | ❌ 无此改动 | **不解决** |

**结论**：升级 0.2.69 推荐（修复内存泄漏对长会话有益），但**不解决空闲后 TTFT 退化**。

### 现有 Patch 状态

`patches/@anthropic-ai+claude-agent-sdk+0.2.12.patch` 将 `spawn` 改为 `fork` + IPC。当前 `sdk.mjs` 第 7594-7600 行已是 `fork()` 调用（patch 已生效）。升级后需验证新版是否原生支持 `fork()`，若已支持则可删除 patch 文件。

### Patch cli.js 的可行性

CLI (`cli.js`) 是 11MB 压缩打包文件，HTTP/2 客户端逻辑深度嵌入。Patch 方式极其脆弱——打包后代码无稳定锚点，每次 SDK 升级都要重做，风险高于收益。**不推荐**。

### 升级步骤（待执行）

1. `npm install @anthropic-ai/claude-agent-sdk@0.2.69`
2. 检查 `node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs` 中 `spawnLocalProcess()` 是否已使用 `fork()`
3. 若已原生 `fork()` → 删除 `patches/@anthropic-ai+claude-agent-sdk+0.2.12.patch`
4. 若仍是 `spawn()` → 创建新 patch `@anthropic-ai+claude-agent-sdk+0.2.69.patch`
5. `npm run compile:electron` 编译验证
6. 重启 app 测试持久化进程功能正常

## 行业调研：长会话历史管理方案 (2026-03-05)

### API 通信机制

**所有主流 LLM API（Anthropic/OpenAI/Google）都是无状态的**，不存在服务端会话管理。每次 API 调用必须发送完整 `messages` 数组。ChatGPT/Claude.ai/Gemini 前端都在客户端/后端层面管理历史。

Claude Agent SDK 的 `resume: claudeSessionId` 不是服务端 session token，而是本地 JSONL 文件索引。SDK 内部从 `~/.claude/projects/` 加载完整会话历史，构造全量 `messages` 数组发给 API。历史越长，API 处理延迟越高（196 条消息 → 8.3s TTFT）。

### 各厂商 Prompt Caching 方案

| 厂商 | 方案 | 缓存命中价格 | TTL | 适用场景 |
|------|------|-------------|-----|---------|
| **Anthropic** | `cache_control: {"type": "ephemeral"}` 自动/显式缓存 | input 价格 1/10 ($0.50/MTok) | 5min (可选 1h) | 多轮对话前缀稳定 |
| **OpenAI** | 自动 prompt caching | 50% 折扣 | 5-10min | 重复前缀 |
| **Google Gemini** | 隐式缓存（≥4096 tokens 自动）+ 显式 Context Caching | 隐式 25% / 显式 75% 折扣 | 隐式自动 / 显式可配 | 固定大文档 + 多轮问答 |

> 来源:
> - Anthropic Prompt Caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
> - OpenAI Conversation State: https://developers.openai.com/api/docs/guides/conversation-state
> - OpenAI Compaction: https://developers.openai.com/api/docs/guides/compaction
> - Google Context Caching: https://ai.google.dev/gemini-api/docs/caching

### OpenAI Responses API — 服务端会话状态

OpenAI 新推出的 Responses API 引入 `previous_response_id`，实现**服务端会话状态管理**，无需客户端重发历史。这是目前唯一提供服务端 session 的主流 API。

### 编码助手 Context Compaction 策略对比

| 工具 | 触发方式 | 策略 | 保留内容 |
|------|---------|------|---------|
| **Claude Code** | 手动 `/compact` 或 ~95% 自动 | LLM 生成摘要，开新 session | 摘要 |
| **Codex CLI** | token 超 180k-244k | checkpoint 摘要 + 保留最近 ~20k | 摘要 + 近期消息 |
| **OpenCode** | 自动 (context - output limit) | 流式摘要 + 旧工具输出裁剪 | 摘要 + 近期 |
| **Amp (Sourcegraph)** | 仅手动 "Handoff" | 不自动压缩，鼓励短对话 | fork/引用 |

> 来源: https://gist.github.com/badlogic/cd2ef65b0697c4dbe2d13fbecb0a0a5f (Context Compaction Research)

### 社区最佳实践

| 方案 | 原理 | 优点 | 缺点 |
|------|------|------|------|
| **滑动窗口** | 保留最近 N 条，丢弃更早消息 | 实现简单，延迟可控 | 丢失早期重要上下文 |
| **摘要压缩** | 用小模型将旧消息压缩为摘要 + 保留最近 K 条 | 平衡成本和质量 | 摘要可能丢失细节 |
| **RAG 记忆检索** | 历史存向量 DB，检索相关片段注入 | 跨 session 长期记忆 | 架构复杂 |
| **Prompt Caching** | 利用 API cache 减少重复前缀处理 | 不改结构，减延迟和费用 | 不减少 context 大小 |

Mem0 报告：智能记忆系统 token 成本降低 80-90%，响应质量提升 26%（vs 全量历史）。

> 来源:
> - Mem0 LLM Chat History Summarization: https://mem0.ai/blog
> - OpenAI Community: https://community.openai.com/t/handling-long-conversations-with-context-management/614212
> - OpenAI Community: https://community.openai.com/t/best-practices-for-cost-efficient-high-quality-context-management-in-long-ai-chats/1373996

### 对 LobsterAI 的适用性评估

| 优先级 | 方案 | 预期效果 | 复杂度 |
|--------|------|---------|--------|
| **P0** | Anthropic Prompt Caching | TTFT 降低 + input 费用降至 1/10 | 低（需验证 SDK 是否透传 `cache_control`） |
| **P1** | 滑动窗口 + 摘要压缩 | 控制上下文大小，避免线性变慢 | 中 |
| **P2** | Auto Compaction（Claude Code 模式） | 超长对话自动处理 | 中高 |
| **P3** | 向量记忆系统升级 | 跨 session 语义记忆 | 高（已有 Memory 基础设施可复用） |

---

## 竞品分析：Alma (alma.now) (2026-03-05)

### 概述

Alma 是 yetone（OpenAI Translator 23.1k+ stars 作者）开发的 AI 桌面应用，支持多 Provider，以"对话速度快"和"本地记忆"为核心卖点。不开源，以下为外部信息推断。

### 技术栈

| 组件 | 技术选型 | 证据来源 |
|------|----------|---------|
| 桌面框架 | Electron | 官网 meta keywords；产出物 .dmg/.exe/.AppImage |
| AI SDK | **Vercel AI SDK** | yetone Twitter 确认 |
| 前端框架 | React (推断) | 与前作 openai-translator 一致；Vercel AI SDK 对 React 支持最好 |
| 架构 | **C/S 分离** | yetone 推文: "Alma is also a clear C/S architecture" |
| 数据库 | SQLite + 向量存储 | changelog 字段操作 + 记忆文档明确 embedding |

> 来源:
> - yetone 确认 Vercel AI SDK: https://x.com/tk103331 (TK 推测后 yetone 确认)
> - yetone 确认 C/S 架构: https://x.com/yetone/status/2002687171950715327
> - Alma 文档: https://alma.now/docs
> - Alma Releases (589 releases): https://github.com/yetone/alma-releases

### 对话速度快的核心设计：Tool Model 双模型架构

| 层级 | 用途 | 推荐模型 | 目标响应时间 |
|------|------|----------|------------|
| **Main Model** | 对话生成 | Claude Opus/Sonnet, GPT-4o | 不限 |
| **Tool Model** | 标题生成、工具选择、参数提取、记忆操作 | gpt-4o-mini, haiku, gemini-flash | < 1s |

文档强调: "If tools feel slow, check your Tool Model configuration. Response time should be under 2.5 seconds for optimal experience."

其他速度优化：
- **Universal Prompt Caching** — changelog v0.0.658 记录启用
- **Auto Compact** — 上下文超阈值(5-95%可配)自动摘要，保留最近 N 条(2-20可配)
- **Streaming 音效** — 4 种 synth 预设，听觉反馈降低等待焦虑

> 来源:
> - Alma Tool Model 文档: https://alma.now/docs/settings/general.html
> - Alma Chat 设置文档: https://alma.now/docs/settings/chat.html

### 记忆系统：向量语义搜索

```
用户消息 → Query Rewriting(Tool Model) → Embedding 相似度检索(threshold 0.7)
                                              → Top-K 记忆注入上下文 → 对话生成(Main Model)
对话结束 → Auto-Summarization(Tool Model) → Embedding 生成 → 向量存储
```

- Embedding 模型: text-embedding-3-small/large, Google Embedding API
- 支持 Incognito Mode（隐身对话不触发记忆）
- 独立记忆管理界面（浏览/搜索/编辑/删除/标签）
- 记忆元数据: importance、durability、tags、source、access_count

> 来源: https://alma.now/docs/features/memory.html, https://alma.now/docs/settings/memory.html

### 与 LobsterAI 的对比

| 维度 | Alma | LobsterAI |
|------|------|-----------|
| AI SDK | Vercel AI SDK (统一多 Provider) | 直接 API + Claude Agent SDK |
| Tool Model 分离 | 有（核心优化） | 无（所有操作用主模型） |
| Prompt Caching | Universal (已启用) | 未启用 |
| Auto Compact | 有（可配阈值+保留数） | 无 |
| 记忆存储 | 向量 embedding + 语义搜索 | 信号模式匹配 + LLM Judge |
| 记忆检索 | 每条消息前自动 semantic search | 通过 system prompt 注入 |
| Query Rewriting | 有 (Tool Model) | 无 |
| 代码执行 | 本地 + VM sandbox | 本地 + VM sandbox |

### 可借鉴之处

1. **Tool Model 分离（P0）** — 标题生成、记忆操作用 haiku/mini 处理，不占用主模型，辅助操作从 3-10s → <1s
2. **Prompt Caching（P0）** — 启用 Anthropic `cache_control`，多轮对话前缀稳定时 TTFT 和费用大幅降低
3. **Auto Compact（P1）** — 长对话自动摘要压缩上下文，避免 token 线性增长导致的延迟和费用

---

## 日志查看

```bash
# 查看 TTFT 相关日志
grep TTFT "~/Library/Application Support/LobsterAI/logs/cowork.log"

# 查看持久化进程日志
grep -E "initPersistent|sendToExisting|cleanupPersistent" "~/Library/Application Support/LobsterAI/logs/cowork.log"

# 查看最近 TTFT 数据
grep "First text stream_event" "~/Library/Application Support/LobsterAI/logs/cowork.log" | tail -10
```

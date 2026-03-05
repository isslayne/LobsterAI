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

## 日志查看

```bash
# 查看 TTFT 相关日志
grep TTFT "~/Library/Application Support/LobsterAI/logs/cowork.log"

# 查看持久化进程日志
grep -E "initPersistent|sendToExisting|cleanupPersistent" "~/Library/Application Support/LobsterAI/logs/cowork.log"

# 查看最近 TTFT 数据
grep "First text stream_event" "~/Library/Application Support/LobsterAI/logs/cowork.log" | tail -10
```

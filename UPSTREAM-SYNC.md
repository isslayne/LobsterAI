# 上游仓库同步清单

> 原始仓库: `netease-youdao/LobsterAI`
> 分叉点: `572a9c4` (Revise LobsterAI core features and capabilities)
> 生成时间: 2026-03-03
> 共 134 个非 merge 提交，按功能分类如下

---
## 同步要求
记得先分析改动的代码，再和我的项目的代码做分析，会不会引起功能阻断、冲突等问题，确保合并后的项目代码正常运行
这些同步的git提交代码功能如果涉及到ui和交互的修改，优先以我的为准，可以先和我确认，我的项目主要就是重构了ui和交互。


## 1. MCP 功能

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-03-02 | `c81069a` | feat: mcp基础功能 |
| [x] | 2026-03-03 | `12f8be3` | mcp 布局优化 |
| [x] | 2026-03-03 | `d03b00a` | 更新mcp市场内容 |

---

## 2. 沙箱 VM 修复

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-02-21 | `8906170` | fix: 解决沙箱中修改模型 api baseurl 后引起的超时问题 |
| [x] | 2026-03-03 | `644c2a5` | fix: 修复沙箱 VM 多项启动和 IPC 问题 |
| [x] | 2026-03-03 | `85cf167` | chore: 更新沙箱 VM 镜像 CDN 地址 (v0.1.4) |
| [x] | 2026-03-03 | `edf203a` | fix: 修复沙箱模式下附件文件无法访问的问题 |

---

## 3. 安全修复

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-03-02 | `83ab864` | fix: bind OpenAI compat proxy to 127.0.0.1 to prevent remote unauthenticated RCE |

---

## 4. 模型 Provider

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [ ] | 2026-02-20 | `a0b359e` | feat: 添加xiaomimimo模型支持 |
| [x] | 2026-02-21 | `278e998` | fix: 修复模型供应商中的一些 bug |
| [x] | 2026-02-21 | `4618c21` | feat: add custom model provider support |
| [x] | 2026-02-24 | `2af6f48` | feat: add GLM Coding Plan support for Zhipu provider |
| [x] | 2026-02-24 | `49cf3cd` | feat: add Qwen Coding Plan support for Alibaba Cloud Bailian |
| [x] | 2026-02-25 | `f87e728` | feat: add Volcengine (火山引擎) model provider support |
| [x] | 2026-02-25 | `27b1c85` | fix: resolve MiniMax OpenAI-compatible API errors in cowork proxy |
| [x] | 2026-02-25 | `28fdf99` | fix: correct URL builder for GLM Coding Plan test connection |
| [x] | 2026-02-26 | `b461975` | Fix-MiniMax OpenAI Invalid Parma |
| [x] | 2026-02-26 | `119e745` | feat: add Moonshot coding plan support and fix Zhipu coding plan for Anthropic format |
| [已有] | 2026-02-26 | `c1459ab` | Fix Default model in the settings |
| [x] | 2026-02-27 | `c3b79da` | feat: customize Ollama model edit dialog to reduce user confusion |
| [x] | 2026-02-27 | `d508bb5` | fix: improve Ollama model support in Cowork proxy |
| [已有] | 2026-02-27 | `92239e3` | fix: add Moonshot/Kimi Coding Plan endpoint switch for cowork sessions |
| [x] | 2026-03-01 | `9f081d8` | fix: disambiguate model selection by provider key |
| [x] | 2026-02-23 | `060e986` | chore: extract provider icons into standalone components |

---

## 5. 图片附件 [已有]

> Fork 已独立实现图片附件预览功能，以下为上游对应提交，供参考对照

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [已有] | 2026-02-27 | `063780a` | feat: cowork 模式支持图片附件 base64 直传给视觉模型 |
| [已有] | 2026-02-27 | `e1766e5` | fix: 修复第二轮对话图片预览不显示及新增聊天图片预览 |
| [已有] | 2026-03-02 | `ff45c22` | fix: startSession 路径丢失 imageAttachments 导致第二轮图片不显示 |
| [已有] | 2026-03-02 | `59c2452` | chore: 添加图片附件流转的调试日志 |

---

## 6. KaTeX 公式 [已有]

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [已有] | 2026-03-02 | `6abaa79` | feat: 支持数理化公式渲染（KaTeX + remark-math） |

---

## 7. IM 相关

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [ ] | 2026-02-22 | `3c82362` | feat: 支持云信 NIM 作为 IM 机器人 |
| [ ] | 2026-02-23 | `e22b6f7` | fix: 关闭云信通道时闪退 |
| [ ] | 2026-02-23 | `17c339f` | chore: 优化开启云信通道时卡顿问题 |
| [x] | 2026-02-23 | `ae267c7` | fix(im): sanitize sensitive data in logs, unify HTTP with proxy support, and retry recoverable 400 errors |
| [x] | 2026-02-24 | `0fb0aac` | fix: 飞书renderMode默认为card，支持markdown；IM返回过滤思考内容 |
| [x] | 2026-02-24 | `4c3d762` | fix: 取消IM会话超时限制 |
| [ ] | 2026-02-24 | `06de409` | feat: Telegram机器人支持User ID白名单机制 |
| [x] | 2026-02-25 | `709f85b` | feat: 钉钉/飞书/Telegram/Discord支持媒体内容输入 |
| [跳过] | 2026-02-25 | `de6605e` | fix: IM多个并发请求不报错，保持和桌面端同样逻辑 |
| [ ] | 2026-02-26 | `ff90b69` | fix: 修改云信机器人配置未能实时生效 |
| [ ] | 2026-02-26 | `0153868` | feat: 云信通道支持发送和接受图片、音频、视频、文件消息 |
| [ ] | 2026-02-26 | `d6553f6` | 添加小蜜蜂im接入 |
| [x] | 2026-02-26 | `748d895` | fix: IM 配置清空bug |
| [x] | 2026-02-26 | `adc0f43` | fix: 飞书系统代理解析格式问题 |
| [ ] | 2026-02-26 | `32a5856` | feat: 支持配置白名单账号 |
| [ ] | 2026-02-27 | `68e7b38` | fix: remove extra closing brace in IMSettings.tsx |
| [ ] | 2026-02-27 | `030670e` | fix: add sendNotificationWithMedia to NimGateway & fix cleanupOldNimMediaFiles call |
| [跳过] | 2026-02-27 | `ac2425f` | fix: 测试连通性时不开启云信通道开关 |
| [跳过] | 2026-03-02 | `ae9d7bb` | fix: 修复云信NIM连通性测试失败的问题 |
| [跳过] | 2026-03-02 | `1359d83` | 支持小蜜蜂账号实时变更 |
| [x] | 2026-03-02 | `e09ac45` | fix: 修复 IM 配置保存的bug & 邮箱配置页交互闪跳的问题 |

---

## 8. 邮箱修复

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-02-28 | `b6e15e8` | fix: 解决自定义邮箱的高级设置的 bug & 优化体验 |
| [x] | 2026-03-02 | `205dd02` | fix: Windows 邮箱连通性测试失败 - npm 检测与依赖安装修复 |
| [x] | 2026-03-03 | `83e9fca` | fix: 修复邮件日期差1天及输出过大问题 |
| [ ] | 2026-02-25 | `cc8e4b2` | feat: add automatic dependency management for imap-smtp-email skill |
| [x] | 2026-02-24 | `b8586a2` | feat: auto install deps for imap-smtp-email skill |

---

## 9. Skill 相关

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-02-22 | `2a19369` | feat: scan ~/.claude/skills for additional skills support |
| [x] | 2026-02-23 | `983c165` | feat: add film search skill |
| [x] | 2026-02-23 | `afd01ac` | feat: 添加 music-search skill |
| [x] | 2026-02-23 | `b87489c` | feat: fix 调用web-search 时搜索引擎有乱码 |
| [x] | 2026-02-23 | `c4db54d` | feat: optimize logic and code |
| [x] | 2026-02-23 | `ad070cf` | feat: mod skill text |
| [x] | 2026-02-24 | `0cc5663` | feat: mod skills tag |
| [x] | 2026-02-24 | `e8244dc` | feat: add seedance & seedream && technology news search skills |
| [x] | 2026-02-26 | `c0b9195` | fix: skill的基本信息解析支持完整的yaml格式 |
| [x] | 2026-02-26 | `292c303` | feat: migrate scripts from Python to JavaScript |
| [x] | 2026-02-26 | `20e6b65` | feat: migrate films-search skill from Python to JavaScript |
| [x] | 2026-02-26 | `7863e46` | feat: migrate music-search skill from Python to JavaScript |
| [x] | 2026-02-26 | `b1235c7` | feat: support version-based skill update on app upgrade |
| [x] | 2026-02-26 | `d36e98d` | feat: add version-based skill update on app upgrade and display version in UI |
| [x] | 2026-02-27 | `703b236` | feat: bundle rss-parser for technology-news-search skill |
| [x] | 2026-02-27 | `c5a3a06` | fix: 修复 websearch skills 中文乱码的问题 |
| [x] | 2026-02-28 | `b8e3818` | feat: auto-close browser after web-search completes |
| [x] | 2026-02-28 | `0963f35` | feat: optimize technology-news-search with parallel fetching, tokenized matching, and tiered fallback |
| [x] | 2026-02-28 | `72d1f0c` | feat: add .sh/.ps1 entry scripts for seedance, seedream, and technology-news-search skills |
| [x] | 2026-03-01 | `5fef710` | feat: bump web-search skill version |
| [x] | 2026-03-02 | `0600e72` | refactor: standardize skill descriptions and improve routing accuracy |
| [x] | 2026-03-02 | `e56384a` | fix: SKILL.md 添加配置已预设说明，避免 cowork AI 误判 .env 缺失 |
| [跳过] | 2026-03-02 | `5f863c5` | feat: update web-search skill build script with dependency installation |
| [x] | 2026-03-02 | `8104a1c` | feat: improve web-search skill build script portability |
| [x] | 2026-03-02 | `bd37205` | feat: 保持浏览器跨搜索复用，避免重复开关抢占焦点 |
| [x] | 2026-03-02 | `45dd68d` | feat: 修改依赖web search的其他skill默认不关闭浏览器 |
| [x] | 2026-03-02 | `ce32d94` | feat: 修改technology-news-search 名称并默认关闭 |
| [跳过] | 2026-03-02 | `8aca4b6` | http -> https |

---

## 10. 应用更新 (in-app update)

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [ ] | 2026-02-27 | `c84b657` | feat: adapt app update API to new response structure with changelog display |
| [ ] | 2026-02-27 | `189184a` | feat: adapt app update to new API structure with changelog, platform-specific downloads and env-based URLs |
| [ ] | 2026-02-27 | `76e124c` | feat: adapt app update to new API with changelog display and platform-specific downloads |
| [ ] | 2026-02-27 | `6037611` | feat: add in-app download with progress and auto-install for app updates |
| [ ] | 2026-02-27 | `e9bd057` | feat: add in-app download with progress bar and auto-install for app updates |
| [x] | 2026-02-27 | `6aecd7b` | feat: switch Windows update installer from silent mode to interactive UI |
| [已有] | 2026-02-27 | `8ddfbf9` | feat: mod download url |

---

## 11. 关于页

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [已有] | 2026-02-27 | `a0e05b3` | feature: 增加关于 |
| [x] | 2026-03-03 | `a7034e7` | feature: 关于中增加服务条款和导出日志的功能 |

---

## 12. 定时任务增强

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-02-27 | `594d216` | feat: 增强定时任务 IM 通知，支持媒体发送和通知目标持久化 |
| [x] | 2026-02-27 | `734644d` | fix: 优化 chat 管理定时任务（查看/修改/删除/启停） |

---

## 13. Windows 修复

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-02-24 | `31f7fb4` | Fix: Windows 安装路径含中文字符导致应用无法启动 |
| [ ] | 2026-02-24 | `6588e96` | fix: resolve app crash when installed to path with non-ASCII characters on Windows |
| [x] | 2026-02-24 | `bab44b1` | fix: mac平台打Windows包运行node-nim报错 |
| [x] | 2026-02-25 | `e4077f9` | fix: pass parent window to dialog.showOpenDialog on Windows |
| [x] | 2026-02-26 | `159dd30` | fix: ensure Windows system PATH and env vars are present for cowork sessions |
| [x] | 2026-02-26 | `d2d1a33` | fix: resolve Windows PATH format incompatibility with git-bash in cowork sessions |
| [x] | 2026-03-02 | `305c13d` | fix: Windows 平台 electron-builder 打包 asar 缺失 dist 目录 |
| [x] | 2026-03-02 | `bf960b2` | fix: 修复 Windows 端提示找不到cygpath的问题 |
| [x] | 2026-03-02 | `b6c6d0e` | fix: 解决 Windows 中文系统 GBK 编码导致命令行输出乱码 |
| [x] | 2026-03-02 | `ac4d371` | fix: Windows 打包时 skill 依赖安装失败 - spawnSync 无法解析 npm.cmd |
| [x] | 2026-03-02 | `4ca5f85` | fix: 修复 Windows 端提示缺少 git bash 的问题 |
| [x] | 2026-03-01 | `298aa63` | feature: add bundled Windows Python runtime support |

---

## 14. Linux 支持

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [x] | 2026-03-02 | `e499e12` | feat: add desktop entry metadata for Linux AppImage builds |
| [x] | 2026-03-02 | `1caa044` | feat: add deb package format to Linux build targets |
| [跳过] | 2026-03-02 | `e6a51c5` | docs: update Linux build output .deb formats in README |

---

## 15. 代码清理 / 版本号 / 配置

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [ ] | 2026-02-21 | `a3e7408` | gitignore |
| [ ] | 2026-02-22 | `afd0878` | fix: gitignore |
| [ ] | 2026-02-22 | `944037a` | fix: rm openspec config |
| [x] | 2026-02-23 | `63fd59e` | chore: upgrade typescript-eslint to v8 and add eslint config |
| [x] | 2026-02-23 | `c003784` | fix: remove obsolete eslint-disable comment for no-var-requires |
| [x] | 2026-02-23 | `a059a55` | chore: remove obsolete eslint-disable comment for no-var-requires & update version |
| [x] | 2026-02-23 | `7435158` | feat: mod electron-builder.json |
| [x] | 2026-02-24 | `c484ef4` | feat: 添加打包资源 |
| [跳过] | 2026-03-02 | `091cd22` | feat: add author metadata to package.json |
| [ ] | 2026-02-27 | `ae69360` | feat: 删除octobot数据迁移逻辑 |

---

## 16. 其他

| 状态 | 日期 | Git ID | 说明 |
|------|------|--------|------|
| [ ] | 2026-02-24 | `4b9d9e7` | feat: fix auto setup status error |
| [x] | 2026-02-26 | `4b6773c` | feat: 支持系统代理设置，默认关闭 |
| [ ] | 2026-02-25 | `a11a551` | feat: mod python to nodejs script |
| [跳过] | 2026-02-28 | `b28f250` | chore: add star history in README |

---

## 时间线同步表

> 按 git 提交时间线排序，用于按顺序同步。版本号提交已排除。
> 状态：`[x]` 已同步 | `[已有]` Fork 已独立实现 | `[dup]` 重复提交 | `[ ]` 待同步

| # | 状态 | 日期 | Git ID | 分类 | 说明 |
|---|------|------|--------|------|------|
| 1 | [ ] | 02-20 | `a0b359e` | Provider | feat: 添加xiaomimimo模型支持 |
| 2 | [x] | 02-21 | `278e998` | Provider | fix: 修复模型供应商中的一些 bug |
| 3 | [x] | 02-21 | `8906170` | 沙箱VM | fix: 解决沙箱中修改模型 api baseurl 后引起的超时问题 |
| 4 | [ ] | 02-21 | `a3e7408` | 配置 | gitignore |
| 5 | [x] | 02-21 | `4618c21` | Provider | feat: add custom model provider support |
| 6 | [x] | 02-22 | `2a19369` | Skill | feat: scan ~/.claude/skills for additional skills support |
| 7 | [ ] | 02-22 | `3c82362` | IM | feat: 支持云信 NIM 作为 IM 机器人 |
| 8 | [ ] | 02-22 | `afd0878` | 配置 | fix: gitignore |
| 9 | [ ] | 02-22 | `944037a` | 配置 | fix: rm openspec config |
| 10 | [x] | 02-23 | `983c165` | Skill | feat: add film search skill |
| 11 | [x] | 02-23 | `c4db54d` | Skill | feat: optimize logic and code |
| 12 | [x] | 02-23 | `b87489c` | Skill | feat: fix 调用web-search 时搜索引擎有乱码 |
| 13 | [x] | 02-23 | `ad070cf` | Skill | feat: mod skill text |
| 14 | [x] | 02-23 | `ae267c7` | IM | fix(im): sanitize sensitive data in logs, unify HTTP with proxy support |
| 15 | [x] | 02-23 | `63fd59e` | 配置 | chore: upgrade typescript-eslint to v8 and add eslint config |
| 16 | [x] | 02-23 | `afd01ac` | Skill | feat: 添加 music-search skill |
| 17 | [x] | 02-23 | `7435158` | 配置 | feat: mod electron-builder.json |
| 18 | [x] | 02-23 | `060e986` | Provider | chore: extract provider icons into standalone components |
| 19 | [ ] | 02-23 | `e22b6f7` | IM | fix: 关闭云信通道时闪退 |
| 20 | [ ] | 02-23 | `17c339f` | IM | chore: 优化开启云信通道时卡顿问题 |
| 21 | [x] | 02-23 | `c003784` | 配置 | fix: remove obsolete eslint-disable comment for no-var-requires |
| 22 | [x] | 02-23 | `a059a55` | 配置 | chore: remove obsolete eslint-disable comment & update version |
| 23 | [x] | 02-24 | `bab44b1` | Windows | fix: mac平台打Windows包运行node-nim报错 |
| 24 | [x] | 02-24 | `0cc5663` | Skill | feat: mod skills tag |
| 25 | [x] | 02-24 | `e8244dc` | Skill | feat: add seedance & seedream && technology news search skills |
| 26 | [x] | 02-24 | `c484ef4` | 配置 | feat: 添加打包资源 |
| 27 | [x] | 02-24 | `b8586a2` | 邮箱 | feat: auto install deps for imap-smtp-email skill |
| 28 | [x] | 02-24 | `0fb0aac` | IM | fix: 飞书renderMode默认为card，支持markdown；IM返回过滤思考内容 |
| 29 | [x] | 02-24 | `4c3d762` | IM | fix: 取消IM会话超时限制 |
| 30 | [x] | 02-24 | `31f7fb4` | Windows | Fix: Windows 安装路径含中文字符导致应用无法启动 |
| 31 | [x] | 02-24 | `06de409` | IM | feat: Telegram机器人支持User ID白名单机制 |
| 32 | [x] | 02-24 | `4b9d9e7` | 其他 | feat: fix auto setup status error |
| 33 | [x] | 02-24 | `2af6f48` | Provider | feat: add GLM Coding Plan support for Zhipu provider |
| 34 | [x] | 02-24 | `49cf3cd` | Provider | feat: add Qwen Coding Plan support for Alibaba Cloud Bailian |
| 35 | [x] | 02-24 | `6588e96` | Windows | fix: resolve app crash when installed to path with non-ASCII characters |
| 36 | [dup] | 02-25 | `227d6d5` | IM | fix: IM多个并发请求不报错 (= #40 de6605e) |
| 37 | [dup] | 02-25 | `709dcf3` | 邮箱 | feat: add automatic dependency management (= #39 cc8e4b2) |
| 38 | [x] | 02-25 | `28fdf99` | Provider | fix: correct URL builder for GLM Coding Plan test connection |
| 39 | [x] | 02-25 | `cc8e4b2` | 邮箱 | feat: add automatic dependency management for imap-smtp-email skill |
| 40 | [x] | 02-25 | `de6605e` | IM | fix: IM多个并发请求不报错，保持和桌面端同样逻辑 |
| 41 | [x] | 02-25 | `a11a551` | 其他 | feat: mod python to nodejs script |
| 42 | [x] | 02-25 | `e4077f9` | Windows | fix: pass parent window to dialog.showOpenDialog on Windows |
| 43 | [x] | 02-25 | `27b1c85` | Provider | fix: resolve MiniMax OpenAI-compatible API errors in cowork proxy |
| 44 | [x] | 02-25 | `f87e728` | Provider | feat: add Volcengine (火山引擎) model provider support |
| 45 | [x] | 02-25 | `709f85b` | IM | feat: 钉钉/飞书/Telegram/Discord支持媒体内容输入 |
| 46 | [x] | 02-26 | `159dd30` | Windows | fix: ensure Windows system PATH and env vars are present |
| 47 | [x] | 02-26 | `d2d1a33` | Windows | fix: resolve Windows PATH format incompatibility with git-bash |
| 48 | [x] | 02-26 | `c0b9195` | Skill | fix: skill的基本信息解析支持完整的yaml格式 |
| 49 | [x] | 02-26 | `b461975` | Provider | Fix-MiniMax OpenAI Invalid Parma |
| 50 | [ ] | 02-26 | `0153868` | IM | feat: 云信通道支持发送和接受图片、音频、视频、文件消息 |
| 51 | [x] | 02-26 | `292c303` | Skill | feat: migrate scripts from Python to JavaScript |
| 52 | [x] | 02-26 | `20e6b65` | Skill | feat: migrate films-search skill from Python to JavaScript |
| 53 | [ ] | 02-26 | `ff90b69` | IM | fix: 修改云信机器人配置未能实时生效 |
| 54 | [已有] | 02-26 | `c1459ab` | Provider | Fix Default model in the settings |
| 55 | [x] | 02-26 | `4b6773c` | 其他 | feat: 支持系统代理设置，默认关闭 |
| 56 | [x] | 02-26 | `7863e46` | Skill | feat: migrate music-search skill from Python to JavaScript |
| 57 | [x] | 02-26 | `119e745` | Provider | feat: add Moonshot coding plan support and fix Zhipu coding plan |
| 58 | [x] | 02-26 | `adc0f43` | IM | fix: 飞书系统代理解析格式问题 |
| 59 | [x] | 02-26 | `b1235c7` | Skill | feat: support version-based skill update on app upgrade |
| 60 | [ ] | 02-26 | `32a5856` | IM | feat: 支持配置白名单账号 |
| 61 | [x] | 02-26 | `d36e98d` | Skill | feat: add version-based skill update on app upgrade and display version in UI |
| 62 | [x] | 02-26 | `748d895` | IM | fix: IM 配置清空bug |
| 63 | [ ] | 02-26 | `d6553f6` | IM | 添加小蜜蜂im接入 |
| 64 | [x] | 02-27 | `703b236` | Skill | feat: bundle rss-parser for technology-news-search skill |
| 65 | [x] | 02-27 | `ae69360` | 配置 | feat: 删除octobot数据迁移逻辑 |
| 66 | [跳过] | 02-27 | `68e7b38` | IM | fix: remove extra closing brace in IMSettings.tsx |
| 67 | [x] | 02-27 | `c84b657` | 更新 | feat: adapt app update API to new response structure with changelog |
| 68 | [x] | 02-27 | `189184a` | 更新 | feat: adapt app update to new API structure with changelog |
| 69 | [x] | 02-27 | `76e124c` | 更新 | feat: adapt app update to new API with changelog display |
| 70 | [x] | 02-27 | `6037611` | 更新 | feat: add in-app download with progress and auto-install |
| 71 | [x] | 02-27 | `e9bd057` | 更新 | feat: add in-app download with progress bar and auto-install |
| 72 | [x] | 02-27 | `594d216` | 定时任务 | feat: 增强定时任务 IM 通知，支持媒体发送和通知目标持久化 |
| 73 | [跳过] | 02-27 | `030670e` | IM | fix: add sendNotificationWithMedia to NimGateway |
| 74 | [x] | 02-27 | `d508bb5` | Provider | fix: improve Ollama model support in Cowork proxy |
| 75 | [x] | 02-27 | `c3b79da` | Provider | feat: customize Ollama model edit dialog to reduce user confusion |
| 76 | [x] | 02-27 | `734644d` | 定时任务 | fix: 优化 chat 管理定时任务（查看/修改/删除/启停） |
| 77 | [x] | 02-27 | `6aecd7b` | 更新 | feat: switch Windows update installer from silent mode to interactive UI |
| 78 | [已有] | 02-27 | `063780a` | 图片 | feat: cowork 模式支持图片附件 base64 直传给视觉模型 |
| 79 | [已有] | 02-27 | `8ddfbf9` | 更新 | feat: mod download url |
| 80 | [已有] | 02-27 | `92239e3` | Provider | fix: add Moonshot/Kimi Coding Plan endpoint switch |
| 81 | [ ] | 02-27 | `a0e05b3` | 关于页 | feature: 增加关于 |
| 82 | [已有] | 02-27 | `e1766e5` | 图片 | fix: 修复第二轮对话图片预览不显示及新增聊天图片预览 |
| 83 | [ ] | 02-27 | `ac2425f` | IM | fix: 测试连通性时不开启云信通道开关 |
| 84 | [x] | 02-27 | `c5a3a06` | Skill | fix: 修复 websearch skills 中文乱码的问题 |
| 85 | [ ] | 02-28 | `b6e15e8` | 邮箱 | fix: 解决自定义邮箱的高级设置的 bug & 优化体验 |
| 86 | [跳过] | 02-28 | `b28f250` | 其他 | chore: add star history in README |
| 87 | [x] | 02-28 | `b8e3818` | Skill | feat: auto-close browser after web-search completes |
| 88 | [x] | 02-28 | `0963f35` | Skill | feat: optimize technology-news-search |
| 89 | [x] | 02-28 | `72d1f0c` | Skill | feat: add .sh/.ps1 entry scripts for seedance, seedream skills |
| 90 | [x] | 03-01 | `5fef710` | Skill | feat: bump web-search skill version |
| 91 | [ ] | 03-01 | `298aa63` | Windows | feature: add bundled Windows Python runtime support |
| 92 | [ ] | 03-01 | `9f081d8` | Provider | fix: disambiguate model selection by provider key |
| 93 | [已有] | 03-02 | `ff45c22` | 图片 | fix: startSession 路径丢失 imageAttachments |
| 94 | [已有] | 03-02 | `59c2452` | 图片 | chore: 添加图片附件流转的调试日志 |
| 95 | [x] | 03-02 | `0600e72` | Skill | refactor: standardize skill descriptions and improve routing accuracy |
| 96 | [x] | 03-02 | `e499e12` | Linux | feat: add desktop entry metadata for Linux AppImage builds |
| 97 | [跳过] | 03-02 | `5f863c5` | Skill | feat: update web-search skill build script with dependency installation |
| 98 | [x] | 03-02 | `8104a1c` | Skill | feat: improve web-search skill build script portability |
| 99 | [x] | 03-02 | `b6c6d0e` | Windows | fix: 解决 Windows 中文系统 GBK 编码导致命令行输出乱码 |
| 100 | [x] | 03-02 | `83ab864` | 安全 | fix: bind OpenAI compat proxy to 127.0.0.1 to prevent RCE |
| 101 | [x] | 03-02 | `ce32d94` | Skill | feat: 修改technology-news-search 名称并默认关闭 |
| 102 | [x] | 03-02 | `305c13d` | Windows | fix: Windows 平台 electron-builder 打包 asar 缺失 dist 目录 |
| 103 | [x] | 03-02 | `bf960b2` | Windows | fix: 修复 Windows 端提示找不到cygpath的问题 |
| 104 | [x] | 03-02 | `1caa044` | Linux | feat: add deb package format to Linux build targets |
| 105 | [ ] | 03-02 | `091cd22` | 配置 | feat: add author metadata to package.json |
| 106 | [x] | 03-02 | `205dd02` | 邮箱 | fix: Windows 邮箱连通性测试失败 - npm 检测与依赖安装修复 |
| 107 | [x] | 03-02 | `e56384a` | Skill | fix: SKILL.md 添加配置已预设说明 |
| 108 | [x] | 03-02 | `bd37205` | Skill | feat: 保持浏览器跨搜索复用，避免重复开关抢占焦点 |
| 109 | [ ] | 03-02 | `e6a51c5` | Linux | docs: update Linux build output .deb formats in README |
| 110 | [x] | 03-02 | `ac4d371` | Windows | fix: Windows 打包时 skill 依赖安装失败 |
| 111 | [x] | 03-02 | `45dd68d` | Skill | feat: 修改依赖web search的其他skill默认不关闭浏览器 |
| 112 | [ ] | 03-02 | `8aca4b6` | Skill | http -> https |
| 113 | [ ] | 03-02 | `ae9d7bb` | IM | fix: 修复云信NIM连通性测试失败的问题 |
| 114 | [已有] | 03-02 | `6abaa79` | KaTeX | feat: 支持数理化公式渲染（KaTeX + remark-math） |
| 115 | [ ] | 03-02 | `c81069a` | MCP | feat: mcp基础功能 |
| 116 | [ ] | 03-02 | `1359d83` | IM | 支持小蜜蜂账号实时变更 |
| 117 | [x] | 03-02 | `4ca5f85` | Windows | fix: 修复 Windows 端提示缺少 git bash 的问题 |
| 118 | [ ] | 03-02 | `e09ac45` | IM | fix: 修复 IM 配置保存的bug & 邮箱配置页交互闪跳的问题 |
| 119 | [ ] | 03-03 | `a7034e7` | 关于页 | feature: 关于中增加服务条款和导出日志的功能 |
| 120 | [ ] | 03-03 | `12f8be3` | MCP | mcp 布局优化 |
| 121 | [ ] | 03-03 | `d03b00a` | MCP | 更新mcp市场内容 |
| 122 | [ ] | 03-03 | `83e9fca` | 邮箱 | fix: 修复邮件日期差1天及输出过大问题 |
| 123 | [x] | 03-03 | `644c2a5` | 沙箱VM | fix: 修复沙箱 VM 多项启动和 IPC 问题 |
| 124 | [x] | 03-03 | `85cf167` | 沙箱VM | chore: 更新沙箱 VM 镜像 CDN 地址 (v0.1.4) |
| 125 | [x] | 03-03 | `edf203a` | 沙箱VM | fix: 修复沙箱模式下附件文件无法访问的问题 |

> **统计**: 共 125 条（排除 9 个版本号提交）。已同步 3 条，Fork 已有 5 条，重复 2 条，待同步 115 条。

---

## 版本号提交（仅供参考，无需同步）

| 日期 | Git ID | 说明 |
|------|--------|------|
| 2026-02-21 | `ce62208` | bump version to 0.1.17 |
| 2026-02-24 | `af6fb8a` | update version |
| 2026-02-24 | `e0b2b94` | update version |
| 2026-02-25 | `49c5e9b` | update version |
| 2026-02-26 | `063a218` | Bump version from 0.1.20 to 0.1.21 |
| 2026-02-27 | `35e80f8` | Bump version from 0.1.21 to 0.1.22 |
| 2026-03-01 | `27e0493` | Bump version from 0.1.22 to 0.1.23 |
| 2026-03-02 | `b71675a` | Bump version from 0.1.23 to 0.1.24 |
| 2026-03-03 | `fb15d07` | Bump version from 0.1.24 to 0.1.25 |

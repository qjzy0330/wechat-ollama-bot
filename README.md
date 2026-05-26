# Wechaty Ollama Bot

## 启动

```bash
cd outputs
npm install
npm run dev
```

扫码登录后，机器人会自动响应私聊和群聊消息。

## 主要命令

- `/help` — 查看可用命令
- `/reset` — 清空当前会话历史
- `/translate` — 翻译文本
- `/summary` — 摘要最近聊天内容

## 摘要命令用法

- 私聊：`/summary` 或 `/summary 7`
- 群聊：`@人机小p /summary` 或 `@人机小p /summary 7`

默认会摘要最近 7 天的对话。可在 `.env` 中修改：

- `SUMMARY_DEFAULT_DAYS` — 默认天数
- `SUMMARY_MAX_MESSAGES` — 最大摘要消息数

## 配置说明

在 `outputs/.env` 中可以配置：

- `WECHATY_PUPPET`：例如 `wechaty-puppet-wechat4u`
- `OLLAMA_HOST`：Ollama 服务地址
- `OLLAMA_MODEL`：模型名称
- `PERSONA`：机器人回复风格
- `GROUP_REPLY_ON_MENTION_ONLY`：群聊是否仅在 @ 机器人时回复
- `PRIVATE_WHITELIST`/`GROUP_WHITELIST`：白名单控制访问

### 自动清理配置

- `CLEANUP_INTERVAL_DAYS`（默认 `7`）：Bot 进程内清理周期
- `CLEANUP_KEEP_DAYS`（默认 `7`）：保留最近多少天的消息

详情参见 [CLEANUP_SETUP.md](CLEANUP_SETUP.md)。

## 定期清理聊天历史（自动化）

本项目支持两层自动清理机制：

### 第一层：Bot 进程内自动清理

Bot 启动时自动注册定时器，在运行过程中每 `CLEANUP_INTERVAL_DAYS` 天自动清理数据库中的过期消息。无需额外配置。

### 第二层：外部定时任务（Windows Task Scheduler）

建议额外配置系统级定时任务以清理登录态等敏感数据。

**快速设置：**

```powershell
cd outputs
powershell -ExecutionPolicy Bypass -File scripts/setup-cleanup-task.ps1
```

该脚本会自动：
- 创建名为 `WechatOllamaBotCleanup` 的 Windows 任务
- 每 7 天凌晨 3:00 自动运行
- 清理 7 天前的历史消息并备份数据库
- 清理 `.env` 中的登录态和 `memory-card.json`（可选）
- 保留最近 14 个备份

**验证和测试：**

```powershell
Get-ScheduledTask -TaskName "WechatOllamaBotCleanup"
schtasks /run /tn "WechatOllamaBotCleanup"
```

**手动执行：**

```bash
cd outputs
node scripts/cleanup-old-messages.js
```

### 数据恢复

所有备份保存在 `data/backups/`：

```powershell
Copy-Item data/backups/conversations-<timestamp>.db data/conversations.db
```

详情参见 [CLEANUP_SETUP.md](CLEANUP_SETUP.md)。

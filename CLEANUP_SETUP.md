# 自动清理配置指南

本项目支持 **两层** 自动清理机制，确保消息数据不会无限增长，同时保护隐私安全。

## 第一层：Bot 进程内自动清理（新增）

Bot 启动后会自动注册一个定时器，按配置周期清理过期的消息记录：

- **启动时**：先执行一次清理
- **运行中**：每 `CLEANUP_INTERVAL_DAYS` 天执行一次
- **清理范围**：消息数据库（`data/conversations.db`）中超过 `CLEANUP_KEEP_DAYS` 天的消息

### 配置（在 `.env` 中设置）

```
CLEANUP_INTERVAL_DAYS=7    # 清理周期（天），默认 7
CLEANUP_KEEP_DAYS=7        # 保留最近多少天的消息，默认 7
```

如果使用 `.env.example` 初始化，这两个值已预设为 `7`。

> **注意**：进程内清理仅清除数据库中的历史消息，不会清除登录态。

---

## 第二层：外部定时任务（Windows Task Scheduler）

通过 Windows Task Scheduler 注册一个每 7 天执行一次的清理任务，**额外覆盖登录态和内存卡文件清理**。

### 一键配置

**PowerShell（推荐）：**
```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-cleanup-task.ps1
```

**或双击运行：**
```
scripts/setup-cleanup-task.bat
```

### 配置后验证

```powershell
Get-ScheduledTask -TaskName "WechatOllamaBotCleanup"
```

### 手动触发测试

```powershell
schtasks /run /tn "WechatOllamaBotCleanup"
```

---

## 清理范围对比

| 项目 | 进程内清理 | 外部定时任务 |
|------|-----------|-------------|
| 消息数据库清理 | ✅ | ✅ |
| 数据库备份 | ❌ | ✅（保留最近 14 个） |
| `.env` 登录态清理 | ❌ | ✅（可选） |
| `memory-card.json` 清理 | ❌ | ✅（可选） |
| 自动执行 | ✅ 随 Bot 运行 | ✅ 系统级定时 |
| Bot 关闭时 | ❌ 不会执行 | ✅ 仍可执行 |

---

## 外部任务参数说明

脚本会自动配置：
- **触发器**：每 7 天运行一次
- **时间**：凌晨 3:00（可在 `setup-cleanup-task.ps1` 中修改 `$TriggerTime`）
- **清理周期**：保留 7 天内的消息
- **备份数量**：保留最近 14 个备份
- **运行身份**：SYSTEM 账户（无需登录）

### 环境变量（影响外部脚本）

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `CLEANUP_DAYS` | `7` | 保留最近多少天的消息 |
| `MAX_BACKUPS` | `14` | 保留最近多少个备份文件 |
| `CLEANUP_CLEAR_AUTH` | `true` | 是否清理 `.env` 登录态和 `memory-card.json` |

---

## 手动管理

### 禁用定时任务
```powershell
Disable-ScheduledTask -TaskName "WechatOllamaBotCleanup"
```

### 启用定时任务
```powershell
Enable-ScheduledTask -TaskName "WechatOllamaBotCleanup"
```

### 删除定时任务
```powershell
Unregister-ScheduledTask -TaskName "WechatOllamaBotCleanup" -Confirm:$false
```

### 手动执行清理（不依赖定时任务）
```bash
cd outputs
node scripts/cleanup-old-messages.js
```

---

## 数据恢复

所有备份保存在 `data/backups/` 目录中：

```powershell
# 列出所有备份
ls data/backups/

# 恢复数据库备份
Copy-Item data/backups/conversations-<timestamp>.db data/conversations.db
```

---

## 常见问题

**Q：两个清理机制会冲突吗？**
A：不会。进程内清理只清理消息数据库，外部任务额外处理登录态和内存卡。两者使用相同的保留天数（默认 7 天），互不干扰。

**Q：想改变清理间隔？**
A：进程内清理修改 `.env` 中的 `CLEANUP_INTERVAL_DAYS`；外部定时任务需修改 `setup-cleanup-task.ps1` 中的 `$IntervalDays`。

**Q：不想让外部任务清理登录态？**
A：设置环境变量 `CLEANUP_CLEAR_AUTH=false`，或修改脚本移除相关步骤。

**Q：数据安全吗？**
A：每次清理前都会自动备份数据库到 `data/backups/`，可随时恢复。登录态和内存卡也会在清理前备份。

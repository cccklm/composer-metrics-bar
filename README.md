# Composer Metrics Bar

[English](README.en.md)

在 T3 Code 输入框底栏查看主代理上轮的生成速度、首字时间、输入缓存命中率和当前上下文占用。适用于 **Windows x64 官方桌面版 v0.1.13**。这是社区维护的非官方补丁，与 T3 Tools, Inc. 无隶属关系。

`生成 42.0 tok/s · 首字 5.2 秒 · 缓存 94.6% · 15%`

| 指标 | 读数含义 |
| --- | --- |
| 生成速度 | 逐条计算上一轮可测速模型调用的输出速度，再取中位数。流式输出时间按首次有效输出或可观测的推理起点计。缺少流式证据时，较长请求可以显示用完整请求耗时计算的保守下限 `≥`。 |
| 整轮均速 | 缺少逐请求计时的时候，显示主代理上轮上报的输出 token 数除以整轮耗时，包含推理和工具等待。 |
| 首字 | 上一轮有计时的请求从开始到首个输出的平均耗时。Codex 直连时可显示「整轮首字」，取原生会话日志里的单轮首字记录。 |
| 缓存 | 上轮上报的缓存输入 token 占输入 token 的比例。优先使用整轮汇总，缺少缓存读数时使用同一轮最近上报的用量。 |
| 上下文 | 当前上下文窗口的占用比例。 |

无需安装 Magpie。补丁从 T3 管理的 Antigravity 会话中读取逐请求用量和计时，从 Codex 的本地会话日志读取整轮首字。若本机有 Magpie 的用量日志，且能用响应 ID 匹配请求，则采用其逐请求计时。读取范围限于日志尾部最近 8 MiB。测速只读取本地数据，无需更改模型路由或账号。对于未记录或无法归属的计时，底栏保留已有读数。可在启动 T3 前设置环境变量 `COMPOSER_METRICS_MAGPIE=off`，仅使用独立的数据源。

## 安装

1. 准备 [Node.js 22.12 或更高版本](https://nodejs.org/) 和 [T3 Code v0.1.13 官方 Windows x64 安装包](https://github.com/pingdotgg/t3code/releases/tag/v0.1.13)。此版本只支持原版归档。可从本项目的上一版安全升级。其他版本、ARM64 构建和装有其他补丁的归档会被拒绝。
2. 在包含 `cli.mjs` 的源码目录打开 PowerShell。
3. 安装依赖，检查本机兼容性。

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
node cli.mjs check
```

4. 看到 `State: original` 或 `State: previous` 后，保存工作并完全退出 T3 Code。运行下面的命令，核对归档和备份位置，输入 `y` 确认。

```powershell
node cli.mjs install
```

5. 看到 `Verified state: installed` 后启动 T3 Code，完成一轮对话再看底栏。鼠标悬停可看明细。

默认目标是 `%LOCALAPPDATA%\Programs\t3code\resources\server.asar`。自定义安装目录可在任一命令后加 `--asar "完整路径\resources\server.asar"`。检查命令只读。安装时工具先备份原件、验证哈希，再替换归档；再次安装会报告当前状态。首次安装后，请保留与目标归档同目录的 `server.asar.composer-metrics-bar.v0.1.13.bak`。

## 恢复

完全退出 T3 Code，在工具目录运行以下命令并确认。看到 `Verified state: original` 后重新启动应用。

```powershell
node cli.mjs restore
```

恢复会核对备份及当前归档的 SHA-256。T3 更新后如显示 `Unsupported archive`，保留新版本并等待匹配的补丁。备份遗失或损坏时，请使用官方安装包修复应用。安装和恢复只处理所选归档、同目录备份和临时文件；会话和账号数据由 T3 Code 管理。

如果文件正被占用，先退出 T3 再重试。如果一次操作被外部强行中断，确认没有安装或恢复进程仍在运行，然后移除报错中指定的空 `.lock` 目录，重新运行 `check`。自动化环境可传 `--yes` 代替确认提示。

## 开发与验证

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd test
```

默认测试使用合成数据和小型归档。要运行官方归档的 CLI 往返与已注入界面的渲染测试，把环境变量 `T3_TEST_VANILLA_ASAR` 指向官方 v0.1.13 x64 的原版 `server.asar` 再执行测试。测试会在临时副本上安装和恢复。Windows CI 还会校验官方安装包的 SHA-256。

自有代码采用 [MIT](LICENSE) 许可证。上游代码与依赖署名见[第三方声明](THIRD_PARTY_NOTICES.md)。

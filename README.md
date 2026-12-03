# Composer Metrics Bar

[English](README.en.md)

在 T3 Code 输入框底栏查看主代理上轮速度、输入缓存命中率和当前上下文占用。适用于 **Windows x64 官方桌面版 v0.1.13**。这是社区维护的非官方补丁，与 T3 Tools, Inc. 无隶属关系。

`上轮 29.3 tok/s · 缓存 94.6% · 15%`

| 指标 | 读数含义 |
| --- | --- |
| 上轮速度 | 主代理上一完整回合的输出 token 数除以整轮秒数，包含推理和工具等待。一轮可以发起多次模型调用。悬停可看输出数和耗时。 |
| 缓存 | 上轮上报的缓存输入 token 占输入 token 的比例。优先使用整轮汇总，缺少缓存读数时使用同一轮最近上报的用量。悬停可看两个精确计数。 |
| 上下文 | 当前上下文窗口的占用比例。悬停可看供应商上报的容量。 |

显示哪些指标取决于供应商上报的数据。已覆盖 Codex 与 Antigravity 格式的回归测试。缺少读数的项会隐藏，明确上报的零会显示。切换模型或供应商时，底栏会重新核对上轮指标的归属。

## 安装

1. 准备 [Node.js 22.12 或更高版本](https://nodejs.org/) 和 [T3 Code v0.1.13 官方 Windows x64 安装包](https://github.com/pingdotgg/t3code/releases/tag/v0.1.13)。此版本只支持原版归档。其他版本、ARM64 构建和装有其他补丁的归档会被拒绝。
2. 下载 [v0.1.0 的 Source code (zip)](https://github.com/cccklm/composer-metrics-bar/releases/tag/v0.1.0)，解压并在包含 `cli.mjs` 的目录打开 PowerShell。
3. 安装依赖，检查本机兼容性。

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
node cli.mjs check
```

4. 看到 `State: original` 后，保存工作并完全退出 T3 Code。运行下面的命令，核对归档和备份位置，输入 `y` 确认。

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

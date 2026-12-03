# Composer Metrics Bar

[中文](README.md)

See the main agent’s last-turn output rate, input cache hit rate and current context usage in the T3 Code composer. Supports the **official Windows x64 desktop build v0.1.13**. This unofficial community patch is independent of T3 Tools, Inc. and has no affiliation with the company.

`Last turn 29.3 tok/s · Cache 94.6% · 15%`

| Metric | Meaning |
| --- | --- |
| Last turn | Output tokens from the main agent’s last completed turn divided by the full elapsed time, including reasoning and tool waits. A turn may contain several model calls. Hover for the output count and elapsed time. |
| Cache | Cached input tokens as a share of reported input. Prefers the turn aggregate and falls back to the latest usage reported within that turn when the aggregate lacks a cache reading. Hover for exact counts. |
| Context | The share of the current context window in use. Hover for the reported capacity. |

The available metrics depend on provider data. Regression tests cover Codex and Antigravity usage formats. Missing readings are hidden and an explicit zero is displayed. When you switch models or providers, the bar checks which turn belongs to the selection.

## Install

1. Install [Node.js 22.12 or later](https://nodejs.org/) and the [official T3 Code v0.1.13 Windows x64 build](https://github.com/pingdotgg/t3code/releases/tag/v0.1.13). The patch checks the stock archive. Other versions, ARM64 builds and archives modified by other patches are unsupported.
2. Download the [v0.1.0 source ZIP](https://github.com/cccklm/composer-metrics-bar/releases/tag/v0.1.0). Extract it and open PowerShell in the folder containing `cli.mjs`.
3. Install dependencies and check compatibility.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
node cli.mjs check
```

4. Once you see `State: original`, save your work and quit T3 Code completely. Run the command below, check the archive and backup paths, then enter `y` to confirm.

```powershell
node cli.mjs install
```

5. Once the command reports `Verified state: installed`, open T3 Code and complete a turn. Hover over a metric to see its inputs.

The default target is `%LOCALAPPDATA%\Programs\t3code\resources\server.asar`. For a custom installation, append `--asar "path\to\resources\server.asar"` to any command. The check is read-only. Installation saves and verifies the original before replacing the archive. Repeating the command reports the current state. Keep `server.asar.composer-metrics-bar.v0.1.13.bak` beside the installed archive.

## Restore

Quit T3 Code, run the following command from the tool directory, and confirm. Restart T3 Code after you see `Verified state: original`.

```powershell
node cli.mjs restore
```

Restore checks both the current archive and the backup against the expected SHA-256. If an app update results in `Unsupported archive`, keep the new version and wait for a matching patch. Use the official installer to repair the app if the backup is missing or damaged. Installation and restoration operate on the selected archive, its adjacent backup and temporary files. T3 Code manages your conversations and account data separately.

If a file is busy, exit T3 Code and retry. After a forcibly interrupted operation, first confirm that no installer or restore process is still running. Remove the empty `.lock` directory named in the error, then run `check` again. For unattended use, pass `--yes` to confirm.

## Development

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd test
```

The default suite uses synthetic data and small test archives. Set `T3_TEST_VANILLA_ASAR` to an original Windows x64 v0.1.13 `server.asar` and rerun the suite to exercise the actual injected renderer and the complete installation and restore commands. Tests modify a temporary copy. Windows CI also verifies the official installer’s SHA-256.

Project code is licensed under [MIT](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for upstream attribution.

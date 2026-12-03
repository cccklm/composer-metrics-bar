# Composer Metrics Bar

[中文](README.md)

See the main agent’s last-turn generation rate, first-token time, input cache hit rate and context usage in the T3 Code composer. Supports the **official Windows x64 desktop build v0.1.13**. This unofficial community patch is independent of T3 Tools, Inc. and has no affiliation with the company.

`Generation 42.0 tok/s · First token 5.2 s · Cache 94.6% · 15%`

| Metric | Meaning |
| --- | --- |
| Generation rate | Median output rate across measurable calls in the last turn. Starts at the first meaningful output or observable reasoning. Without stream evidence, sufficiently large calls can show a conservative lower bound (`≥`) based on the full request duration. |
| Full-turn rate | Fallback when call timing is unavailable. Output tokens reported by the main agent divided by the full turn duration, including reasoning and tool waits. |
| First token | Mean time to first output across timed calls in the last turn. With native Codex logs, a turn-level reading may be available and is labeled accordingly. |
| Cache | Cached input tokens as a share of reported input. Prefers the turn aggregate and falls back to the latest usage reported within that turn when the aggregate lacks a cache reading. |
| Context | The share of the current context window in use. |

Magpie is optional. The patch reads per-call usage and timing from T3-managed Antigravity sessions and the turn-level first-token time from local Codex session logs. If the local Magpie usage log contains a matching response ID, it can supply request timing. The patch reads the latest 8 MiB of that log. Measurements are local and require no model routing or account changes. When timing is missing or cannot be matched, the other readings remain available. Set `COMPOSER_METRICS_MAGPIE=off` before launching T3 to use only native readings.

## Install

1. Install [Node.js 22.12 or later](https://nodejs.org/) and the [official T3 Code v0.1.13 Windows x64 build](https://github.com/pingdotgg/t3code/releases/tag/v0.1.13). The patch checks the stock archive and supports upgrades from the previous Composer Metrics Bar build. Other versions, ARM64 builds and archives modified by other patches are unsupported.
2. Open PowerShell in the source directory containing `cli.mjs`.
3. Install dependencies and check compatibility.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
node cli.mjs check
```

4. Once you see `State: original` or `State: previous`, save your work and quit T3 Code completely. Run the command below, check the archive and backup paths, then enter `y` to confirm.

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

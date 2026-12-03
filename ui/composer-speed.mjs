import { createHash } from "node:crypto";

export const THREAD_ROUTE_VIEW_ENTRY =
  "apps/server/dist/client/assets/ThreadRouteView-CBonv_3i.js";

export const EXPECTED_THREAD_ROUTE_VIEW_SHA256 =
  "5464DDF4E47841A1799079FDC05145474013F8C268224390B2DCCF3F76521C9F";

const HEADER_ANCHOR =
  "var XG=[],ZG=new Set([`preparing`,`queued`,`starting`,`running`,`waiting`]),QG=[],$G=[],eK=[],tK=[],nK=[],rK=[],iK=[],aK=[],oK=new Set,sK=No(oo),cK=()=>{};function lK(e){let t=(0,Q.c)(831),n=Et(),r=pn()";

const VIEW_COMPOSER_START = "}):null,Vv;t[560]!==Ko";
const VIEW_COMPOSER_PROPS = "||t[668]!==fu?(Vv=Cd?(0,$.jsx)(TB,{canOperateThread:y,";
const COMPOSER_HEADER = "TB=(0,Z.memo)(function(e){let t=(0,Q.c)(1230),n=Et(),r=pn()";
const FOOTER_MEMO_READ = "||t[1222]!==Bc?(fp=Ia&&zc.state.phase===`idle`?null:";
const FOOTER_MEMO_WRITE = ",t[1222]=Bc,t[1223]=fp):fp=t[1223];";
const FOOTER_CONTROLS =
  "(0,$.jsx)(`div`,{ref:es,\"data-chat-composer-controls\":`footer`,\"data-chat-composer-footer-controls\":`true`,className:Sr(`relative flex min-w-0 flex-1 items-center justify-end gap-0.5`,Hc&&`hidden`),children:xu})";

/**
 * Normalizes an Effect DateTime.Utc instance, timestamp number, Date, or ISO
 * string into finite epoch milliseconds, or null when missing or invalid.
 */
export function readTimestampMs(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    if (value.trim().length === 0) return null;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === "object" && value !== null) {
    if (
      typeof value.epochMilliseconds === "number" &&
      Number.isFinite(value.epochMilliseconds)
    ) {
      return value.epochMilliseconds;
    }
    if (typeof value.epochMillis === "number" && Number.isFinite(value.epochMillis)) {
      return value.epochMillis;
    }
  }
  return null;
}

/**
 * Canonicalizes a model identifier using live provider catalog aliases and
 * upstream T3 model-slug aliases so equivalent spellings match without hiding
 * reroutes to distinct models.
 */
export function normalizeModelIdentifier(model, driver, providerModels) {
  if (typeof model !== "string") return null;
  const raw = model.trim();
  if (raw.length === 0) return null;

  if (Array.isArray(providerModels)) {
    for (const entry of providerModels) {
      if (!entry || entry.isCustom !== true || typeof entry.slug !== "string") continue;
      if (entry.slug.trim() === raw) return raw;
    }
    const rawLower = raw.toLowerCase();
    for (const entry of providerModels) {
      if (!entry || entry.isCustom === true || typeof entry.slug !== "string") continue;
      const slug = entry.slug.trim();
      if (!slug) continue;
      if (slug.toLowerCase() === rawLower) return slug;
      if (Array.isArray(entry.aliases)) {
        for (const alias of entry.aliases) {
          if (typeof alias === "string" && alias.trim().toLowerCase() === rawLower) {
            return slug;
          }
        }
      }
    }
  }

  const staticAliases = {
    codex: {
      "gpt-5-codex": "gpt-5.4",
      "5.4": "gpt-5.4",
      "5.3": "gpt-5.3-codex",
      "gpt-5.3": "gpt-5.3-codex",
      "5.3-spark": "gpt-5.3-codex-spark",
      "gpt-5.3-spark": "gpt-5.3-codex-spark",
    },
    cursor: {
      composer: "composer-2",
      "composer-1": "composer-1.5",
      "opus-4.6-thinking": "claude-opus-4-6",
      "opus-4.6": "claude-opus-4-6",
      "sonnet-4.6-thinking": "claude-sonnet-4-6",
      "sonnet-4.6": "claude-sonnet-4-6",
      "opus-4.5-thinking": "claude-opus-4-5",
      "opus-4.5": "claude-opus-4-5",
    },
    claudeAgent: {
      "claude-opus-5-5": "claude-opus-5-5",
      opus: "claude-opus-5-5",
      "opus-5.5": "claude-opus-5-5",
      "claude-opus-5.5": "claude-opus-5-5",
      "claude-sonnet-5-5": "claude-sonnet-5-5",
      sonnet: "claude-sonnet-5-5",
      "sonnet-5.5": "claude-sonnet-5-5",
      "claude-sonnet-5.5": "claude-sonnet-5-5",
      "claude-fable-5-2": "claude-fable-5-2",
      fable: "claude-fable-5-2",
      "fable-5.2": "claude-fable-5-2",
      "claude-fable-5.2": "claude-fable-5-2",
      "claude-fable-5-1": "claude-fable-5-1",
      "fable-5.1": "claude-fable-5-1",
      "claude-fable-5.1": "claude-fable-5-1",
      "claude-opus-5": "claude-opus-5",
      "opus-5": "claude-opus-5",
      "claude-opus-5.0": "claude-opus-5",
      "claude-opus-5-0": "claude-opus-5",
      "claude-opus-4-8": "claude-opus-4-8",
      "opus-4.8": "claude-opus-4-8",
      "claude-opus-4.8": "claude-opus-4-8",
      "claude-opus-4-7": "claude-opus-4-7",
      "opus-4.7": "claude-opus-4-7",
      "claude-opus-4.7": "claude-opus-4-7",
      "claude-opus-4-6": "claude-opus-4-6",
      "opus-4.6": "claude-opus-4-6",
      "claude-opus-4.6": "claude-opus-4-6",
      "claude-sonnet-5": "claude-sonnet-5",
      "sonnet-5": "claude-sonnet-5",
      "claude-sonnet-5.0": "claude-sonnet-5",
      "claude-sonnet-5-0": "claude-sonnet-5",
      "claude-sonnet-4-6": "claude-sonnet-4-6",
      "sonnet-4.6": "claude-sonnet-4-6",
      "claude-sonnet-4.6": "claude-sonnet-4-6",
      "claude-haiku-5-5": "claude-haiku-5-5",
      haiku: "claude-haiku-5-5",
      "haiku-5.5": "claude-haiku-5-5",
      "claude-haiku-5.5": "claude-haiku-5-5",
      "claude-haiku-4-5": "claude-haiku-4-5",
      "haiku-4.5": "claude-haiku-4-5",
      "claude-haiku-4.5": "claude-haiku-4-5",
    },
  };

  if (driver === "codex" || driver === "cursor") {
    const map = staticAliases[driver];
    if (Object.prototype.hasOwnProperty.call(map, raw)) {
      return map[raw];
    }
    return raw;
  }

  if (driver === "claudeAgent") {
    const claudeMap = staticAliases.claudeAgent;
    const withoutAnthropic = raw.replace(/^anthropic\//i, "");
    const withoutCtx = withoutAnthropic.replace(/\[1m\]$/i, "");
    const claudeCandidates = [
      withoutCtx.toLowerCase(),
      withoutCtx.replace(/-\d{8}$/u, "").toLowerCase(),
    ];
    for (const candidate of claudeCandidates) {
      if (Object.prototype.hasOwnProperty.call(claudeMap, candidate)) {
        return claudeMap[candidate];
      }
    }
  }

  return raw;
}

/**
 * Returns true when two model identifiers refer to the same canonical model
 * under the active provider catalog and alias rules.
 */
export function areEquivalentModels(leftModel, rightModel, driver, providerModels) {
  const left = normalizeModelIdentifier(leftModel, driver, providerModels);
  const right = normalizeModelIdentifier(rightModel, driver, providerModels);
  return left !== null && right !== null && left === right;
}

/**
 * Finds the strictly attributed completed main-root turn and measures its
 * unrounded output rate. `selection` can provide the live composer pick.
 */
function readCompletedTurn(projection, selection) {
  if (!projection || typeof projection !== "object") return null;
  const thread = projection.thread;
  if (!thread || typeof thread !== "object") return null;
  if (thread.lineage?.relationshipToParent === "subagent") return null;

  const activeProviderThreadId = thread.activeProviderThreadId;
  if (typeof activeProviderThreadId !== "string" || activeProviderThreadId.length === 0) {
    return null;
  }

  const providerThreads = Array.isArray(projection.providerThreads)
    ? projection.providerThreads
    : [];
  const activeProviderThread = providerThreads.find(
    (candidate) => candidate && candidate.id === activeProviderThreadId,
  );
  if (!activeProviderThread) return null;
  if (activeProviderThread.ownerNodeId != null) return null;
  if (
    activeProviderThread.appThreadId != null &&
    activeProviderThread.appThreadId !== thread.id
  ) {
    return null;
  }

  const selObj = selection && typeof selection === "object" ? selection : null;
  const selModelSelection =
    selObj && selObj.modelSelection && typeof selObj.modelSelection === "object"
      ? selObj.modelSelection
      : selObj;
  const hasSelectionInstance =
    selModelSelection !== null &&
    Object.prototype.hasOwnProperty.call(selModelSelection, "instanceId");
  const hasSelectionModel =
    selModelSelection !== null &&
    Object.prototype.hasOwnProperty.call(selModelSelection, "model");

  const currentInstanceId = hasSelectionInstance
    ? (selModelSelection.instanceId ?? null)
    : (thread.modelSelection?.instanceId ?? thread.providerInstanceId ?? null);
  const currentModel = hasSelectionModel
    ? (selModelSelection.model ?? null)
    : (thread.modelSelection?.model ?? null);

  if (
    currentInstanceId != null &&
    activeProviderThread.providerInstanceId != null &&
    activeProviderThread.providerInstanceId !== currentInstanceId
  ) {
    return null;
  }

  const runs = Array.isArray(projection.runs) ? projection.runs : [];
  const nodes = Array.isArray(projection.nodes) ? projection.nodes : [];
  const attempts = Array.isArray(projection.attempts) ? projection.attempts : [];
  const providerTurns = Array.isArray(projection.providerTurns)
    ? projection.providerTurns
    : [];
  if (runs.length === 0 || nodes.length === 0 || providerTurns.length === 0) {
    return null;
  }

  const nodesById = new Map();
  for (const node of nodes) {
    if (node && typeof node.id === "string") nodesById.set(node.id, node);
  }
  const attemptsById = new Map();
  for (const attempt of attempts) {
    if (attempt && typeof attempt.id === "string") attemptsById.set(attempt.id, attempt);
  }

  const findLatestTurnForRun = (run, rootNodeId) => {
    let latestTurn = null;
    for (const turn of providerTurns) {
      if (!turn || turn.promptDropped === true) continue;
      if (turn.providerThreadId !== activeProviderThreadId) continue;
      if (turn.nodeId !== rootNodeId) continue;
      if (typeof turn.runAttemptId !== "string" || turn.runAttemptId.length === 0) {
        continue;
      }
      if (run.activeAttemptId != null && turn.runAttemptId !== run.activeAttemptId) {
        continue;
      }
      if (
        latestTurn === null ||
        (typeof turn.ordinal === "number" ? turn.ordinal : 0) >=
          (typeof latestTurn.ordinal === "number" ? latestTurn.ordinal : 0)
      ) {
        latestTurn = turn;
      }
    }
    return latestTurn;
  };

  let latestTerminatedRun = null;
  let latestTerminatedOrdinal = -Infinity;
  for (const run of runs) {
    if (!run || run.status === "rolled_back") continue;
    if (run.threadId != null && run.threadId !== thread.id) continue;

    let isTerminated =
      run.status === "completed" ||
      run.status === "interrupted" ||
      run.status === "failed" ||
      run.status === "cancelled";

    if (run.status === "waiting") {
      const rootNode = typeof run.rootNodeId === "string" ? nodesById.get(run.rootNodeId) : null;
      const waitingTurn =
        rootNode && run.providerThreadId === activeProviderThreadId
          ? findLatestTurnForRun(run, rootNode.id)
          : null;
      if (
        waitingTurn &&
        waitingTurn.status !== "pending" &&
        waitingTurn.status !== "running"
      ) {
        isTerminated = true;
      }
    }

    if (!isTerminated) continue;
    const ordinal = typeof run.ordinal === "number" ? run.ordinal : 0;
    if (ordinal >= latestTerminatedOrdinal) {
      latestTerminatedOrdinal = ordinal;
      latestTerminatedRun = run;
    }
  }

  if (!latestTerminatedRun) return null;
  if (
    latestTerminatedRun.status !== "completed" &&
    latestTerminatedRun.status !== "waiting"
  ) {
    return null;
  }
  if (latestTerminatedRun.providerThreadId !== activeProviderThreadId) return null;

  if (currentInstanceId != null) {
    if (
      latestTerminatedRun.providerInstanceId != null &&
      latestTerminatedRun.providerInstanceId !== currentInstanceId
    ) {
      return null;
    }
    if (
      latestTerminatedRun.modelSelection?.instanceId != null &&
      latestTerminatedRun.modelSelection.instanceId !== currentInstanceId
    ) {
      return null;
    }
  }

  const rootNode =
    typeof latestTerminatedRun.rootNodeId === "string"
      ? nodesById.get(latestTerminatedRun.rootNodeId)
      : null;
  if (
    !rootNode ||
    rootNode.kind !== "root_turn" ||
    rootNode.countsForRun !== true ||
    rootNode.parentNodeId != null ||
    rootNode.runId !== latestTerminatedRun.id ||
    (rootNode.threadId != null && rootNode.threadId !== thread.id) ||
    (rootNode.providerThreadId != null &&
      rootNode.providerThreadId !== activeProviderThreadId)
  ) {
    return null;
  }

  if (attemptsById.size > 0) {
    if (typeof latestTerminatedRun.activeAttemptId !== "string") return null;
    const activeAttempt = attemptsById.get(latestTerminatedRun.activeAttemptId);
    if (
      !activeAttempt ||
      activeAttempt.status === "superseded" ||
      activeAttempt.runId !== latestTerminatedRun.id ||
      activeAttempt.rootNodeId !== rootNode.id ||
      activeAttempt.providerThreadId !== activeProviderThreadId
    ) {
      return null;
    }
  }

  const latestTurn = findLatestTurnForRun(latestTerminatedRun, rootNode.id);
  if (!latestTurn || latestTurn.status !== "completed") return null;

  const usage = latestTurn.turnTokenUsage;
  if (!usage || typeof usage !== "object") return null;
  if (usage.usageStatus !== "complete") return null;
  if (usage.usageScope != null && usage.usageScope !== "main_agent") return null;
  if (usage.localCommand === true) return null;
  if (
    typeof usage.outputTokens !== "number" ||
    !Number.isFinite(usage.outputTokens) ||
    usage.outputTokens <= 0
  ) {
    return null;
  }

  const driver = selObj?.driver ?? activeProviderThread.driver ?? currentInstanceId ?? null;
  const providerModels = Array.isArray(selObj?.models) ? selObj.models : null;
  const requestedModel = latestTerminatedRun.modelSelection?.model ?? null;

  if (currentModel != null && requestedModel != null) {
    if (!areEquivalentModels(requestedModel, currentModel, driver, providerModels)) {
      return null;
    }
  }

  const expectedModel = currentModel ?? requestedModel;
  const reportedModels = [];
  if (typeof latestTurn.model === "string" && latestTurn.model.trim().length > 0) {
    reportedModels.push(latestTurn.model);
  }
  if (Array.isArray(usage.models)) {
    for (const reported of usage.models) {
      if (typeof reported === "string" && reported.trim().length > 0) {
        reportedModels.push(reported);
      }
    }
  }

  if (reportedModels.length > 0) {
    const baselineModel = expectedModel ?? reportedModels[0];
    for (const reported of reportedModels) {
      if (!areEquivalentModels(reported, baselineModel, driver, providerModels)) {
        return null;
      }
    }
  }

  const startedMs = readTimestampMs(latestTurn.startedAt);
  const completedMs = readTimestampMs(latestTurn.completedAt);
  if (startedMs === null || completedMs === null || completedMs <= startedMs) {
    return null;
  }

  const durationMs = completedMs - startedMs;
  const rate = usage.outputTokens / (durationMs / 1000);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  return { turn: latestTurn, speed: { rate, outputTokens: usage.outputTokens, durationMs } };
}

export function describeCompletedRate(projection, selection) {
  return readCompletedTurn(projection, selection)?.speed.rate ?? null;
}

function describeCacheUsage(usage) {
  const { inputTokens, cachedInputTokens } = usage ?? {};
  if (!Number.isFinite(inputTokens) || inputTokens <= 0 ||
      !Number.isFinite(cachedInputTokens) || cachedInputTokens < 0) {
    return null;
  }
  const percent = Math.min(100, (cachedInputTokens / inputTokens) * 100);
  return { percent, inputTokens, cachedInputTokens };
}

function describeContextWindow(projection, contextWindow, selection) {
  const { usedTokens, maxTokens, usedPercentage } = contextWindow ?? {};
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) return null;
  const thread = projection?.thread;
  if (thread?.lineage?.relationshipToParent === "subagent") return null;
  const activeProviderThread = Array.isArray(projection?.providerThreads)
    ? projection.providerThreads.find((candidate) => candidate && candidate.id === thread?.activeProviderThreadId)
    : null;
  const threadInstanceId = activeProviderThread?.providerInstanceId ??
    thread?.modelSelection?.instanceId ?? thread?.providerInstanceId;
  const currentInstanceId = (selection?.modelSelection ?? selection)?.instanceId;
  if (currentInstanceId && threadInstanceId && currentInstanceId !== threadInstanceId) return null;

  const hasUsedTokens = Number.isFinite(usedTokens) && usedTokens >= 0;
  const rawPercent = usedPercentage ?? (hasUsedTokens ? (usedTokens / maxTokens) * 100 : null);
  if (!Number.isFinite(rawPercent)) return null;
  const percent = Math.round(Math.min(100, Math.max(0, rawPercent)));
  const tone = percent >= 90 ? "error" : percent >= 80 ? "warning" : "normal";
  return { percent, tone, usedTokens: hasUsedTokens ? usedTokens : null, maxTokens };
}

export function describeComposerTelemetry(projection, contextWindow, selection) {
  const completed = readCompletedTurn(projection, selection);
  // The v0.1.13 usage contract requires an explicit main-agent scope.
  const validated = completed?.turn.turnTokenUsage.usageScope === "main_agent" ? completed : null;
  const turnUsage = validated?.turn.turnTokenUsage;
  const cachedInputTokens = turnUsage?.cachedInputTokens;
  const hasCacheReading = Number.isFinite(cachedInputTokens) && cachedInputTokens >= 0;
  return {
    speed: validated?.speed ?? null,
    cache: describeCacheUsage(hasCacheReading ? turnUsage : validated?.turn.tokenUsage),
    context: describeContextWindow(projection, contextWindow, selection),
  };
}

function formatCompactTokenCount(tokens, keepTrailingZero = false) {
  const format = (scaled) => keepTrailingZero ? scaled.toFixed(1) : scaled.toFixed(1).replace(/\.0$/, "");
  if (tokens >= 1_000_000) return `${format(tokens / 1_000_000)}M`;
  if (tokens >= 1_000) return `${format(tokens / 1_000)}K`;
  return String(tokens);
}

export function formatComposerTelemetryDisplay({ speed, cache, context } = {}, locale) {
  if (!speed && !cache && !context) return null;
  const isZh = typeof locale === "string" && /^zh(?:$|[-_])/i.test(locale.trim());
  const numberFormat = new Intl.NumberFormat(isZh ? "zh-CN" : "en-US");
  const display = { speed: null, cache: null, context: null };
  if (speed) {
    const { rate, outputTokens, durationMs } = speed;
    const value = rate < 1 ? rate.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")
      : rate < 1000 ? rate.toFixed(1) : String(Math.round(rate));
    const output = numberFormat.format(outputTokens);
    const seconds = `${(durationMs / 1000).toFixed(durationMs < 100 ? 3 : 1)}s`;
    const unit = "tok/s";
    const title = isZh
      ? `主代理上轮速率：${value} ${unit}（精确输出 ${output} 个 token / 整轮时长 ${seconds}，含推理和工具等待；同一轮可包含多次调用）`
      : `Main-agent last turn rate: ${value} ${unit} (${output} ${outputTokens === 1 ? "output token" : "output tokens"} / ${seconds} full-turn duration, incl. reasoning & tool wait; a turn may include multiple calls)`;
    display.speed = { label: isZh ? "上轮" : "Last turn", value, unit, title };
  }
  if (cache) {
    const value = `${cache.percent.toFixed(1)}%`;
    const cached = numberFormat.format(cache.cachedInputTokens);
    const input = numberFormat.format(cache.inputTokens);
    const labelPrefix = speed ? "" : (isZh ? "上轮 " : "Last turn ");
    const title = isZh
      ? `主代理上轮上报的输入中，${input} 个 token 有 ${cached} 个命中缓存（命中率 ${value}；同一轮可包含多次调用）`
      : `Of the ${input} ${cache.inputTokens === 1 ? "input token" : "input tokens"} reported in the main agent's last turn, ${cached} hit cache (${value} hit rate; a turn may include multiple calls)`;
    display.cache = { label: `${labelPrefix}${isZh ? "缓存" : "Cache"}`, value, title };
  }
  if (context) {
    const value = `${context.percent}%`;
    const max = formatCompactTokenCount(context.maxTokens);
    const counts = context.usedTokens === null
      ? `${isZh ? "上限" : "max"} ${max}`
      : `${formatCompactTokenCount(context.usedTokens)} / ${max}`;
    const title = isZh ? `上下文窗口：${value}（${counts} tokens）` : `Context window: ${value} (${counts} tokens)`;
    display.context = { value, title, percent: context.percent, tone: context.tone };
  }
  return display;
}

/**
 * Formats a positive tokens-per-second rate into localized single-line text
 * that explicitly states the whole-turn measurement basis.
 */
export function formatComposerSpeedDisplay(rate, locale) {
  const formatted =
    rate >= 10
      ? String(Math.round(rate))
      : rate >= 1
        ? rate.toFixed(1).replace(/\.0$/, "")
        : rate.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  const isZh = typeof locale === "string" && /^zh(?:$|[-_])/i.test(locale.trim());
  if (isZh) {
    return {
      text: `上一轮 · ≈ ${formatted} tok/s（整轮均值）`,
      title: "按上一完整回合输出 token 数除以整轮总耗时计算",
    };
  }
  return {
    text: `Last turn · ≈ ${formatted} tok/s (full-turn avg)`,
    title: "Output tokens divided by total elapsed duration of the last completed turn",
  };
}

function renderComposerTelemetry({ jsx, jsxs }, projection, contextWindow, isDraftHero, isEmbedded, locale, selection) {
  if (isEmbedded || isDraftHero) return null;
  const telemetry = describeComposerTelemetry(projection, contextWindow, selection);
  const display = formatComposerTelemetryDisplay(telemetry, locale);
  if (!display) return null;

  const valueStyle = { fontWeight: 600, color: "var(--foreground)" };
  const metricStyle = { display: "inline-flex", alignItems: "baseline", gap: "3px", flexShrink: 0 };
  const segments = [];
  const { speed, cache, context } = display;
  if (speed) {
    segments.push(jsxs("span", {
      "data-composer-speed": "true", style: metricStyle, title: speed.title,
      children: [
        jsx("span", { style: { color: "var(--muted-foreground)" }, children: speed.label }),
        jsx("span", { style: valueStyle, children: speed.value }),
        jsx("span", { style: { fontSize: "11px", color: "var(--muted-foreground)", opacity: 0.85 }, children: speed.unit }),
      ],
    }, "speed"));
  }
  if (cache) {
    segments.push(jsxs("span", {
      "data-composer-cache": "true", style: metricStyle, title: cache.title,
      children: [
        jsx("span", { style: { color: "var(--muted-foreground)" }, children: cache.label }),
        jsx("span", { style: valueStyle, children: cache.value }),
      ],
    }, "cache"));
  }
  if (context) {
    const circle = { cx: 8, cy: 8, r: 5.75, fill: "none", strokeWidth: 2 };
    const circumference = 2 * Math.PI * circle.r;
    const stroke = context.tone === "error" ? "var(--destructive, #ef4444)"
      : context.tone === "warning" ? "var(--warning, #f59e0b)" : "var(--info, #3b82f6)";
    const ring = jsxs("svg", {
      width: 14, height: 14, viewBox: "0 0 16 16", "aria-hidden": true,
      style: { flexShrink: 0, transform: "rotate(-90deg)" },
      children: [
        jsx("circle", { ...circle, stroke: "var(--muted-foreground)", strokeOpacity: 0.28 }),
        jsx("circle", {
          ...circle, stroke, strokeLinecap: "round", strokeOpacity: context.percent === 0 ? 0 : 1,
          strokeDasharray: circumference, strokeDashoffset: circumference * (1 - context.percent / 100),
        }),
      ],
    });
    segments.push(jsxs("span", {
      "data-composer-context": "true", title: context.title,
      style: { display: "inline-flex", alignItems: "center", gap: "4px", flexShrink: 0 },
      children: [ring, jsx("span", { style: valueStyle, children: context.value })],
    }, "context"));
  }

  return jsx("div", {
    "data-composer-telemetry": "true", className: "tabular-nums",
    style: {
      display: "inline-flex", alignItems: "center", gap: "6px", marginInlineEnd: "8px",
      minWidth: 0, flexShrink: 1, flexBasis: 0, flexGrow: 1, maxWidth: "max-content",
      overflow: "hidden", whiteSpace: "nowrap", fontSize: "12px", lineHeight: "16px",
      userSelect: "none", color: "var(--muted-foreground)",
    },
    children: segments.flatMap((segment, index) => index === 0 ? [segment] : [
      jsx("span", {
        "aria-hidden": true,
        style: { color: "var(--muted-foreground)", opacity: 0.45, flexShrink: 0 },
        children: "·",
      }, `separator-${index}`),
      segment,
    ]),
  });
}

function sameContextWindow(left, right) {
  // The upstream derivation allocates a fresh snapshot even when these values are unchanged.
  return left === right || (left != null && right != null &&
    Object.is(left.usedTokens, right.usedTokens) && Object.is(left.maxTokens, right.maxTokens) &&
    Object.is(left.usedPercentage, right.usedPercentage));
}

function sha256Upper(text) {
  return createHash("sha256").update(text, "utf8").digest("hex").toUpperCase();
}

function assertUniqueAnchor(source, anchor, label) {
  const first = source.indexOf(anchor);
  if (first === -1) {
    throw new Error(`Missing required anchor (${label}) in ${THREAD_ROUTE_VIEW_ENTRY}`);
  }
  const last = source.lastIndexOf(anchor);
  if (first !== last) {
    throw new Error(`Anchor (${label}) is not unique in ${THREAD_ROUTE_VIEW_ENTRY}`);
  }
  return first;
}

function assertAbsentSymbol(source, symbol) {
  if (source.includes(symbol)) {
    throw new Error(`Injected symbol "${symbol}" already exists in ${THREAD_ROUTE_VIEW_ENTRY}`);
  }
}

/**
 * Patches the exact baseline bundle to show passive telemetry in the composer footer.
 */
export function applyComposerSpeedBundlePatch(originalSource) {
  if (typeof originalSource !== "string") {
    throw new TypeError("originalSource must be a string");
  }

  const originalSha256 = sha256Upper(originalSource);
  if (originalSha256 !== EXPECTED_THREAD_ROUTE_VIEW_SHA256) {
    throw new Error(
      `Unexpected SHA-256 for ${THREAD_ROUTE_VIEW_ENTRY}: expected ${EXPECTED_THREAD_ROUTE_VIEW_SHA256}, got ${originalSha256}`,
    );
  }

  for (const symbol of [
    "__t3ComposerTelemetry",
    "__cs",
    '"data-composer-telemetry"',
    '"data-composer-speed"',
    '"data-composer-cache"',
    '"data-composer-context"',
  ]) {
    assertAbsentSymbol(originalSource, symbol);
  }

  const injectedHelpers = [
    "const __t3ComposerTelemetryRuntime=(()=>{",
    readTimestampMs.toString(),
    normalizeModelIdentifier.toString(),
    areEquivalentModels.toString(),
    readCompletedTurn.toString(),
    describeCacheUsage.toString(),
    describeContextWindow.toString(),
    describeComposerTelemetry.toString(),
    formatCompactTokenCount.toString(),
    formatComposerTelemetryDisplay.toString(),
    renderComposerTelemetry.toString(),
    sameContextWindow.toString(),
    "function readLocale(){",
    "const active=(typeof es===`function`?es():``)||(typeof document!==`undefined`?document.documentElement?.lang:``)||`en`;",
    "return String(active);",
    "}",
    "return{readLocale,renderComposerTelemetry,sameContextWindow};",
    "})();",
  ]
    .join("\n")
    .replace(/\r\n?/g, "\n");

  const viewTelemetry = [
    "let __csLoc=__t3ComposerTelemetryRuntime.readLocale();",
    "let __csDraftSel=fs?Pt:null;",
    "let __csInst=__csDraftSel?.instanceId??ps??Ys??Zr?.modelSelection?.instanceId??null;",
    "let __csMod=__csDraftSel?.model??(ps&&ps!==Ys?null:Qs)??(Zr?.modelSelection?.instanceId===__csInst?(Zr?.modelSelection?.model??null):null);",
    "let __csProv=(Array.isArray(ds)?ds.find(e=>e&&e.instanceId===__csInst):null)??(Zs?.instanceId===__csInst?Zs:null);",
    "let __csDrv=__csProv?.driver??(__csInst===Ys?Ks:null)??null;",
    "let __csMods=__csProv?.models??null;",
    "let __csChanged=t[831]!==q||!__t3ComposerTelemetryRuntime.sameContextWindow(t[832],vl)||t[833]!==Su||t[834]!==h||t[835]!==__csLoc||t[836]!==__csInst||t[837]!==__csMod||t[838]!==__csDrv||t[839]!==__csMods;",
    "if(__csChanged){t[840]=__t3ComposerTelemetryRuntime.renderComposerTelemetry($,q,vl,Su,h,__csLoc,{instanceId:__csInst,model:__csMod,driver:__csDrv,models:__csMods});t[831]=q;t[832]=vl;t[833]=Su;t[834]=h;t[835]=__csLoc;t[836]=__csInst;t[837]=__csMod;t[838]=__csDrv;t[839]=__csMods;}",
    "let __csNode=t[840];",
  ].join("");

  const replacements = [
    [HEADER_ANCHOR, HEADER_ANCHOR.replace("function lK(e){", () => `${injectedHelpers}\nfunction lK(e){`).replace("(0,Q.c)(831)", "(0,Q.c)(841)"), "ChatView header"],
    [VIEW_COMPOSER_START, `}):null;${viewTelemetry}let Vv;t[560]!==Ko`, "ChatView composer memo start"],
    [VIEW_COMPOSER_PROPS, "||t[668]!==fu||__csChanged?(Vv=Cd?(0,$.jsx)(TB,{__t3ComposerTelemetry:__csNode,canOperateThread:y,", "ChatView composer props"],
    [COMPOSER_HEADER, COMPOSER_HEADER.replace("(1230)", "(1234)"), "ChatComposer header"],
    [FOOTER_MEMO_READ, "||t[1222]!==Bc||t[1230]!==e.__t3ComposerTelemetry||t[1231]!==tu||t[1232]!==pu||t[1233]!==au?(fp=Ia&&zc.state.phase===`idle`?null:", "ChatComposer footer memo dependencies"],
    [FOOTER_MEMO_WRITE, ",t[1222]=Bc,t[1230]=e.__t3ComposerTelemetry,t[1231]=tu,t[1232]=pu,t[1233]=au,t[1223]=fp):fp=t[1223];", "ChatComposer footer memo writes"],
    [FOOTER_CONTROLS, FOOTER_CONTROLS.replace("(0,$.jsx)", () => "(0,$.jsxs)").replace(
      "children:xu", "children:[!Hc&&!tu&&!Ca&&pu===0&&!au?(e.__t3ComposerTelemetry??null):null,xu]",
    ), "ChatComposer footer controls"],
  ];
  let patchedSource = originalSource;
  for (const [anchor, replacement, label] of replacements) {
    assertUniqueAnchor(originalSource, anchor, label);
    patchedSource = patchedSource.replace(anchor, () => replacement);
  }

  const patchedSha256 = sha256Upper(patchedSource);
  return {
    patchedSource,
    originalSha256,
    patchedSha256,
  };
}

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
 * Validates completed main-agent turn identity, ownership, and model matching
 * without requiring complete token usage so TTFT can still be queried.
 */
function readCompletedTurnIdentity(projection, selection) {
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

  const usage =
    latestTurn.turnTokenUsage && typeof latestTurn.turnTokenUsage === "object"
      ? latestTurn.turnTokenUsage
      : null;
  if (usage) {
    if (usage.usageScope != null && usage.usageScope !== "main_agent") return null;
    if (usage.localCommand === true) return null;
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
  if (usage && Array.isArray(usage.models)) {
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

  return { turn: latestTurn, usage };
}

/**
 * Finds the strictly attributed completed main-root turn and measures its
 * unrounded output rate. `selection` can provide the live composer pick.
 */
function readCompletedTurn(projection, selection) {
  const identity = readCompletedTurnIdentity(projection, selection);
  if (!identity) return null;
  const { turn: latestTurn, usage } = identity;
  if (!usage || usage.usageStatus !== "complete") return null;
  if (
    typeof usage.outputTokens !== "number" ||
    !Number.isFinite(usage.outputTokens) ||
    usage.outputTokens <= 0
  ) {
    return null;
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

function readValidatedCompletedTurn(projection, selection) {
  const completed = readCompletedTurn(projection, selection);
  // The v0.1.13 usage contract requires an explicit main-agent scope.
  return completed?.turn.turnTokenUsage.usageScope === "main_agent" ? completed : null;
}

export function describeComposerTurnTarget(projection, selection) {
  const identity = readCompletedTurnIdentity(projection, selection);
  if (!identity) return null;
  const threadId =
    typeof projection?.thread?.id === "string" && projection.thread.id.length > 0
      ? projection.thread.id
      : null;
  const providerTurnId =
    typeof identity.turn?.id === "string" && identity.turn.id.length > 0
      ? identity.turn.id
      : null;
  if (!threadId || !providerTurnId) return null;
  const completed = readValidatedCompletedTurn(projection, selection);
  return {
    threadId,
    providerTurnId,
    completed: completed ?? { turn: identity.turn, speed: null },
  };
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
  const validated = readValidatedCompletedTurn(projection, selection);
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

function formatRateValue(rate, lowerBound = false) {
  const digits = rate < 1 ? 2 : rate < 1000 ? 1 : 0;
  const scale = 10 ** digits;
  const truncated = Math.floor(rate * scale) / scale;
  const shown = lowerBound ? truncated > rate ? truncated - 1 / scale : truncated : rate;
  const formatted = shown.toFixed(digits);
  return digits === 2 ? formatted.replace(/0+$/, "").replace(/\.$/, "") : formatted;
}

export function formatTtftDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return null;
  if (ms >= 999.5) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.max(1, Math.round(ms))}ms`;
}

function formatSourceName(source, isZh) {
  if (source === "magpie") return "Magpie";
  if (source === "antigravity") return "Antigravity";
  if (source === "codex") return "Codex";
  return isZh ? "本地测速" : "Local timing";
}

export function parseComposerTurnMetricsResponse(payload, expectedProviderTurnId) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  if (
    typeof expectedProviderTurnId !== "string" ||
    expectedProviderTurnId.length === 0 ||
    payload.providerTurnId !== expectedProviderTurnId
  ) {
    return null;
  }
  const source =
    payload.source === "magpie" || payload.source === "antigravity" || payload.source === "codex"
      ? payload.source
      : payload.source === null
        ? null
        : undefined;
  if (source === undefined) return null;

  let speed = null;
  if (payload.speed !== null && payload.speed !== undefined) {
    const s = payload.speed;
    if (
      typeof s === "object" &&
      !Array.isArray(s) &&
      typeof s.rate === "number" &&
      Number.isFinite(s.rate) &&
      s.rate > 0 &&
      typeof s.sampleCount === "number" &&
      Number.isInteger(s.sampleCount) &&
      s.sampleCount > 0 &&
      typeof s.lowerBound === "boolean"
    ) {
      speed = { rate: s.rate, sampleCount: s.sampleCount, lowerBound: s.lowerBound };
    }
  }

  let ttft = null;
  if (payload.ttft !== null && payload.ttft !== undefined) {
    const t = payload.ttft;
    if (
      typeof t === "object" &&
      !Array.isArray(t) &&
      typeof t.ms === "number" &&
      Number.isFinite(t.ms) &&
      t.ms > 0 &&
      typeof t.sampleCount === "number" &&
      Number.isInteger(t.sampleCount) &&
      t.sampleCount > 0 &&
      (t.scope === "request" || t.scope === "turn")
    ) {
      ttft = { ms: t.ms, sampleCount: t.sampleCount, scope: t.scope };
      if (["magpie", "antigravity", "codex"].includes(t.source)) ttft.source = t.source;
    }
  }

  return {
    providerTurnId: payload.providerTurnId,
    source: speed || ttft ? source : null,
    speed,
    ttft,
  };
}

function normalizeLoopbackHttpOrigin(rawUrl) {
  if (typeof rawUrl !== "string" || rawUrl.trim().length === 0) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" || parsed.username !== "" || parsed.password !== "") {
    return null;
  }
  const hostname = parsed.hostname.trim().toLowerCase().replace(/^\[(.*)\]$/, "$1");
  if (hostname !== "127.0.0.1" && hostname !== "::1" && hostname !== "localhost") {
    return null;
  }
  return parsed.origin;
}

function readReadyDesktopPrimaryOrigin(desktopBridge) {
  if (
    !desktopBridge ||
    typeof desktopBridge.getLocalEnvironmentBootstraps !== "function" ||
    typeof desktopBridge.getLocalEnvironmentBearerToken !== "function"
  ) {
    return null;
  }
  let bootstraps;
  try {
    bootstraps = desktopBridge.getLocalEnvironmentBootstraps();
  } catch {
    return null;
  }
  if (!Array.isArray(bootstraps)) return null;
  const primary = bootstraps.find((entry) => entry && entry.id === "primary") ?? null;
  // T3 publishes the bootstrap token only while the primary backend is ready.
  if (typeof primary?.bootstrapToken !== "string" || primary.bootstrapToken.trim() === "") {
    return null;
  }
  return normalizeLoopbackHttpOrigin(primary.httpBaseUrl);
}

export function isSameOriginHost({
  environmentId = null,
  threadEnvironmentId = null,
  primaryEnvironmentId = null,
  httpBaseUrl = null,
  targetTag = null,
  pageOrigin = typeof window !== "undefined" && window?.location ? window.location.origin : null,
} = {}) {
  if (typeof pageOrigin !== "string" || !/^https?:\/\/[^/]+$/i.test(pageOrigin)) {
    return false;
  }
  if (
    threadEnvironmentId != null &&
    environmentId != null &&
    threadEnvironmentId !== environmentId
  ) {
    return false;
  }
  const effectiveEnvId = threadEnvironmentId ?? environmentId ?? null;
  if (effectiveEnvId == null) return false;
  if (primaryEnvironmentId != null && effectiveEnvId !== primaryEnvironmentId) {
    return false;
  }
  if (targetTag != null && targetTag !== "PrimaryConnectionTarget") {
    return false;
  }
  if (typeof httpBaseUrl === "string" && httpBaseUrl.trim().length > 0) {
    try {
      return new URL(httpBaseUrl).origin === pageOrigin;
    } catch {
      return false;
    }
  }
  return (
    primaryEnvironmentId != null &&
    effectiveEnvId === primaryEnvironmentId &&
    targetTag === "PrimaryConnectionTarget"
  );
}

export function resolveComposerMetricsHost({
  environmentId = null,
  threadEnvironmentId = null,
  primaryEnvironmentId = null,
  httpBaseUrl = null,
  presentationHttpBaseUrl = null,
  targetTag = null,
  presentationTargetTag = null,
  pageOrigin = typeof window !== "undefined" && window?.location ? window.location.origin : null,
  desktopBridge = typeof window !== "undefined" ? (window?.desktopBridge ?? null) : null,
} = {}) {
  if (typeof pageOrigin !== "string") return null;

  if (/^https?:\/\/[^/]+$/i.test(pageOrigin)) {
    const allowed = isSameOriginHost({
      environmentId,
      threadEnvironmentId,
      primaryEnvironmentId,
      httpBaseUrl,
      targetTag,
      pageOrigin,
    });
    return allowed
      ? { mode: "same-origin-cookie", origin: pageOrigin, key: `same-origin:${pageOrigin}` }
      : null;
  }

  if (pageOrigin !== "t3code://app") {
    return null;
  }
  if (
    threadEnvironmentId != null &&
    environmentId != null &&
    threadEnvironmentId !== environmentId
  ) {
    return null;
  }
  const effectiveEnvId = threadEnvironmentId ?? environmentId ?? null;
  if (typeof effectiveEnvId !== "string" || effectiveEnvId.length === 0) {
    return null;
  }
  if (typeof primaryEnvironmentId !== "string" || primaryEnvironmentId.length === 0) {
    return null;
  }
  if (effectiveEnvId !== primaryEnvironmentId) {
    return null;
  }
  if (targetTag !== "PrimaryConnectionTarget") {
    return null;
  }
  if (presentationTargetTag != null && presentationTargetTag !== "PrimaryConnectionTarget") {
    return null;
  }

  const targetOrigin = normalizeLoopbackHttpOrigin(httpBaseUrl);
  if (!targetOrigin) return null;
  if (typeof presentationHttpBaseUrl === "string" && presentationHttpBaseUrl.trim().length > 0) {
    const presOrigin = normalizeLoopbackHttpOrigin(presentationHttpBaseUrl);
    if (!presOrigin || presOrigin !== targetOrigin) return null;
  }

  const bridgeOrigin = readReadyDesktopPrimaryOrigin(desktopBridge);
  if (!bridgeOrigin || bridgeOrigin !== targetOrigin) {
    return null;
  }

  return {
    mode: "desktop-primary-bearer",
    origin: bridgeOrigin,
    key: `desktop-bearer:${bridgeOrigin}`,
  };
}

export function formatComposerTelemetryDisplay(input = {}, locale) {
  const { speed = null, cache = null, context = null, turnMetrics } = input ?? {};
  const hasExplicitTurnMetrics = turnMetrics !== undefined;
  const backendSpeed =
    turnMetrics && typeof turnMetrics === "object" ? (turnMetrics.speed ?? null) : null;
  const backendTtft =
    turnMetrics && typeof turnMetrics === "object" ? (turnMetrics.ttft ?? null) : null;
  const source =
    turnMetrics && typeof turnMetrics === "object" ? (turnMetrics.source ?? null) : null;

  if (!speed && !backendSpeed && !backendTtft && !cache && !context) return null;

  const isZh = typeof locale === "string" && /^zh(?:$|[-_])/i.test(locale.trim());
  const numberFormat = new Intl.NumberFormat(isZh ? "zh-CN" : "en-US");
  const display = hasExplicitTurnMetrics
    ? { speed: null, ttft: null, cache: null, context: null }
    : { speed: null, cache: null, context: null };

  if (backendSpeed) {
    const formattedRate = formatRateValue(backendSpeed.rate, backendSpeed.lowerBound);
    const value = backendSpeed.lowerBound ? `≥${formattedRate}` : formattedRate;
    const unit = "tok/s";
    const src = formatSourceName(source, isZh);
    const count = numberFormat.format(backendSpeed.sampleCount);
    const title = isZh
      ? `主代理上轮生成速率（${src}，${backendSpeed.sampleCount === 1 ? "1 次请求" : `${count} 次请求中位数`}）：${value} ${unit}${backendSpeed.lowerBound ? "（属保守下限，按含等待的请求时间或缓冲窗口统计）" : "（按输出流窗口统计）"}`
      : `Main-agent last turn generation rate (${src}, ${backendSpeed.sampleCount === 1 ? "1 request" : `median of ${count} requests`}): ${value} ${unit}${backendSpeed.lowerBound ? " (conservative lower bound; includes request wait or buffering)" : " (measured over output stream window)"}`;
    display.speed = {
      label: isZh ? "生成" : "Gen",
      value,
      unit,
      title,
      kind: "generation",
      lowerBound: backendSpeed.lowerBound,
    };
  } else if (speed) {
    const { rate, outputTokens, durationMs } = speed;
    const value = formatRateValue(rate);
    const output = numberFormat.format(outputTokens);
    const seconds = `${(durationMs / 1000).toFixed(durationMs < 100 ? 3 : 1)}s`;
    const unit = "tok/s";
    if (hasExplicitTurnMetrics) {
      const title = isZh
        ? `主代理上轮整轮均速：${value} ${unit}（精确输出 ${output} 个 token / 整轮时长 ${seconds}，含推理和工具等待；后端无可靠逐请求生成速度时回退显示）`
        : `Main-agent last turn full-turn avg: ${value} ${unit} (${output} ${outputTokens === 1 ? "output token" : "output tokens"} / ${seconds} full-turn duration, incl. reasoning & tool wait; fallback when per-request generation speed is unavailable)`;
      display.speed = { label: isZh ? "整轮均速" : "Turn avg", value, unit, title };
    } else {
      const title = isZh
        ? `主代理上轮速率：${value} ${unit}（精确输出 ${output} 个 token / 整轮时长 ${seconds}，含推理和工具等待；同一轮可包含多次调用）`
        : `Main-agent last turn rate: ${value} ${unit} (${output} ${outputTokens === 1 ? "output token" : "output tokens"} / ${seconds} full-turn duration, incl. reasoning & tool wait; a turn may include multiple calls)`;
      display.speed = { label: isZh ? "上轮" : "Last turn", value, unit, title };
    }
  }

  if (backendTtft) {
    const value = formatTtftDuration(backendTtft.ms);
    if (value) {
      const src = formatSourceName(backendTtft.source ?? source, isZh);
      const count = numberFormat.format(backendTtft.sampleCount);
      if (backendTtft.scope === "turn") {
        const title = isZh
          ? `主代理上轮整轮首字耗时（${src}，整轮口径）：${value}`
          : `Main-agent last turn full-turn TTFT (${src}, turn-level): ${value}`;
        display.ttft = { label: isZh ? "整轮首字" : "Turn TTFT", value, title, scope: "turn" };
      } else {
        const title = isZh
          ? `主代理上轮首字耗时（${src}，本轮有计时请求均值，共 ${count} 次请求）：${value}`
          : `Main-agent last turn TTFT (${src}, mean of ${count} timed ${backendTtft.sampleCount === 1 ? "request" : "requests"} in this turn): ${value}`;
        display.ttft = { label: isZh ? "首字" : "TTFT", value, title, scope: "request" };
      }
    }
  }

  if (cache) {
    const value = `${cache.percent.toFixed(1)}%`;
    const cached = numberFormat.format(cache.cachedInputTokens);
    const input = numberFormat.format(cache.inputTokens);
    const hasTurnContext = Boolean(display.speed || display.ttft);
    const labelPrefix = hasTurnContext ? "" : (isZh ? "上轮 " : "Last turn ");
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

function estimateSegmentWidth(segment) {
  if (!segment) return 0;
  if (segment.key === "context") {
    return 20 + String(segment.text ?? "").length * 8;
  }
  let width = 6;
  const text = String(segment.text ?? "");
  for (let idx = 0; idx < text.length; idx++) {
    const code = text.charCodeAt(idx);
    width += code > 0x2e80 ? 13 : 7.5;
  }
  return Math.ceil(width);
}

export function selectVisibleTelemetrySegments(segments, availableWidth, segmentWidths) {
  if (!Array.isArray(segments) || segments.length === 0) return [];
  if (typeof availableWidth !== "number" || !Number.isFinite(availableWidth)) {
    return segments;
  }
  if (availableWidth <= 0) return [];

  const separatorStep = 17;
  const widthOf = (seg) => {
    const measured = segmentWidths instanceof Map ? segmentWidths.get(seg.measureKey) : undefined;
    return typeof measured === "number" && Number.isFinite(measured) && measured > 0
      ? measured
      : estimateSegmentWidth(seg);
  };
  const fits = (candidate) => {
    if (candidate.length === 0) return false;
    let total = separatorStep * (candidate.length - 1);
    for (const seg of candidate) total += widthOf(seg);
    return total <= availableWidth;
  };

  if (fits(segments)) return segments;

  const has = (key) => segments.some((seg) => seg.key === key);
  const without = (dropped) => segments.filter((seg) => !dropped.has(seg.key));

  const candidates = [];
  if (has("ttft")) candidates.push(without(new Set(["ttft"])));
  if (has("cache")) candidates.push(without(new Set(["ttft", "cache"])));
  if (has("speed") && has("cache") && has("context")) {
    candidates.push(without(new Set(["ttft", "speed"])));
  }
  if (has("speed")) candidates.push(without(new Set(["ttft", "cache", "speed"])));
  if (has("cache") && !has("context")) candidates.push(without(new Set(["ttft", "speed"])));

  for (const candidate of candidates) {
    if (fits(candidate)) return candidate;
  }
  return [];
}

function measureTelemetryAvailableWidth(parent, telemetryEl) {
  if (!parent || !telemetryEl || typeof getComputedStyle !== "function") return null;
  const parentStyle = getComputedStyle(parent);
  const padStart = Number.parseFloat(parentStyle.paddingInlineStart) || 0;
  const padEnd = Number.parseFloat(parentStyle.paddingInlineEnd) || 0;
  const colGap = Number.parseFloat(parentStyle.columnGap || parentStyle.gap) || 0;
  const innerWidth = Math.max(0, parent.clientWidth - padStart - padEnd);
  const siblings = Array.from(parent.children).filter((child) => {
    if (child === telemetryEl) return false;
    return getComputedStyle(child).display !== "none";
  });
  let controlsWidth = 0;
  for (const sibling of siblings) {
    controlsWidth += sibling.getBoundingClientRect().width;
  }
  if (siblings.length > 1) {
    controlsWidth += colGap * (siblings.length - 1);
  }
  const spacing = siblings.length > 0 ? 8 + colGap : 0;
  return Math.max(0, Math.floor(innerWidth - controlsWidth - spacing));
}

function renderComposerTelemetry(
  { jsx, jsxs },
  projection,
  contextWindow,
  isDraftHero,
  isEmbedded,
  locale,
  selection,
  options = null,
) {
  if (isEmbedded || isDraftHero) return null;
  const telemetry = describeComposerTelemetry(projection, contextWindow, selection);
  const turnMetrics = options && Object.prototype.hasOwnProperty.call(options, "turnMetrics")
    ? options.turnMetrics
    : null;
  const display = formatComposerTelemetryDisplay({ ...telemetry, turnMetrics }, locale);
  if (!display) return null;

  const valueStyle = { fontWeight: 600, color: "var(--foreground)" };
  const metricStyle = { display: "inline-flex", alignItems: "baseline", gap: "3px", flexShrink: 0 };
  const allSegments = [];
  const { speed, ttft, cache, context } = display;

  if (speed) {
    allSegments.push({
      key: "speed",
      text: `${speed.label} ${speed.value} ${speed.unit}`,
      measureKey: `speed:${speed.label}|${speed.value}|${speed.unit}`,
      node: jsxs("span", {
        "data-composer-speed": "true",
        style: metricStyle,
        title: speed.title,
        children: [
          jsx("span", { style: { color: "var(--muted-foreground)" }, children: speed.label }),
          jsx("span", { style: valueStyle, children: speed.value }),
          jsx("span", { style: { fontSize: "11px", color: "var(--muted-foreground)", opacity: 0.85 }, children: speed.unit }),
        ],
      }, "speed"),
    });
  }
  if (ttft) {
    allSegments.push({
      key: "ttft",
      text: `${ttft.label} ${ttft.value}`,
      measureKey: `ttft:${ttft.label}|${ttft.value}`,
      node: jsxs("span", {
        "data-composer-ttft": "true",
        style: metricStyle,
        title: ttft.title,
        children: [
          jsx("span", { style: { color: "var(--muted-foreground)" }, children: ttft.label }),
          jsx("span", { style: valueStyle, children: ttft.value }),
        ],
      }, "ttft"),
    });
  }
  if (cache) {
    allSegments.push({
      key: "cache",
      text: `${cache.label} ${cache.value}`,
      measureKey: `cache:${cache.label}|${cache.value}`,
      node: jsxs("span", {
        "data-composer-cache": "true",
        style: metricStyle,
        title: cache.title,
        children: [
          jsx("span", { style: { color: "var(--muted-foreground)" }, children: cache.label }),
          jsx("span", { style: valueStyle, children: cache.value }),
        ],
      }, "cache"),
    });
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
    allSegments.push({
      key: "context",
      text: context.value,
      measureKey: `context:${context.value}`,
      node: jsxs("span", {
        "data-composer-context": "true",
        title: context.title,
        style: { display: "inline-flex", alignItems: "center", gap: "4px", flexShrink: 0 },
        children: [ring, jsx("span", { style: valueStyle, children: context.value })],
      }, "context"),
    });
  }

  const visibleSegments = selectVisibleTelemetrySegments(
    allSegments,
    options?.availableWidth ?? null,
    options?.segmentWidths ?? null,
  );

  if (visibleSegments.length === 0) {
    if (options?.telemetryRef) {
      return jsx("div", {
        ref: options.telemetryRef,
        "data-composer-telemetry": "true",
        "data-composer-telemetry-collapsed": "true",
        "aria-hidden": true,
        style: { display: "none" },
      });
    }
    return null;
  }

  return jsx("div", {
    ...(options?.telemetryRef ? { ref: options.telemetryRef } : {}),
    "data-composer-telemetry": "true",
    className: "tabular-nums",
    style: {
      display: "inline-flex", alignItems: "center", gap: "6px", marginInlineEnd: "8px",
      minWidth: 0, flexShrink: 1, flexBasis: 0, flexGrow: 1, maxWidth: "max-content",
      overflow: "hidden", whiteSpace: "nowrap", fontSize: "12px", lineHeight: "16px",
      userSelect: "none", color: "var(--muted-foreground)",
    },
    children: visibleSegments.flatMap((segment, index) => index === 0 ? [segment.node] : [
      jsx("span", {
        "aria-hidden": true,
        style: { color: "var(--muted-foreground)", opacity: 0.45, flexShrink: 0 },
        children: "·",
      }, `separator-${index}`),
      segment.node,
    ]),
  });
}

export function createComposerTelemetryComponent(jsxApi, reactApi, observeResizeFn) {
  if (!jsxApi || !reactApi || typeof reactApi.useState !== "function") {
    return null;
  }

  function ComposerTelemetry(props) {
    const {
      projection,
      contextWindow,
      isDraftHero,
      isEmbedded,
      locale,
      selection,
      environmentId,
      sameOrigin,
      metricsHost: explicitMetricsHost,
    } = props;

    const metricsHost =
      explicitMetricsHost !== undefined
        ? explicitMetricsHost
        : sameOrigin === true
          ? { mode: "same-origin-cookie", origin: null, key: "same-origin" }
          : null;
    const hostMode = metricsHost?.mode ?? null;
    const hostOrigin = metricsHost?.origin ?? null;
    const hostKey = metricsHost?.key ?? null;

    const target = describeComposerTurnTarget(projection, selection);
    const threadId = target?.threadId ?? null;
    const providerTurnId = target?.providerTurnId ?? null;
    const requestKey =
      !isEmbedded && !isDraftHero && hostKey && hostMode && threadId && providerTurnId
        ? `${hostKey}\0${environmentId ?? ""}\0${threadId}\0${providerTurnId}`
        : null;

    const [metricsState, setMetricsState] = reactApi.useState(null);
    const [availableWidth, setAvailableWidth] = reactApi.useState(null);
    const [measureEpoch, setMeasureEpoch] = reactApi.useState(0);
    const telemetryRef = reactApi.useRef(null);
    const segmentWidthsRef = reactApi.useRef(new Map());
    const activeKeyRef = reactApi.useRef(requestKey);
    activeKeyRef.current = requestKey;

    reactApi.useEffect(() => {
      if (!requestKey || !threadId || !providerTurnId || typeof fetch !== "function") {
        setMetricsState((prev) => (prev === null ? prev : null));
        return undefined;
      }

      const isSameOriginCookie = hostMode === "same-origin-cookie";
      const isDesktopBearer = hostMode === "desktop-primary-bearer";
      const trustedOrigin = isDesktopBearer ? normalizeLoopbackHttpOrigin(hostOrigin) : null;
      if ((!isSameOriginCookie && !isDesktopBearer) || (isDesktopBearer && !trustedOrigin)) {
        setMetricsState((prev) => (prev === null ? prev : null));
        return undefined;
      }

      const retryDelaysMs = [500, 1500];
      let cancelled = false;
      let timerId = null;
      let controller = null;
      const expectedKey = requestKey;
      const expectedTurnId = providerTurnId;
      const params = new URLSearchParams({ threadId, providerTurnId });
      const url = isDesktopBearer
        ? `${trustedOrigin}/api/composer-metrics/turn?${params.toString()}`
        : `/api/composer-metrics/turn?${params.toString()}`;

      const clearRetryTimer = () => {
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
      };

      const isStale = (attemptController) =>
        cancelled || attemptController?.signal?.aborted || activeKeyRef.current !== expectedKey;

      const dispatchFetch = (attemptController) => {
        if (!isDesktopBearer) {
          return Promise.resolve(
            fetch(url, {
              method: "GET",
              credentials: "same-origin",
              headers: { accept: "application/json" },
              ...(attemptController ? { signal: attemptController.signal } : {}),
            }),
          );
        }

        const bridge = typeof window !== "undefined" ? (window?.desktopBridge ?? null) : null;
        const pageOrigin =
          typeof window !== "undefined" && window?.location ? window.location.origin : null;
        if (
          pageOrigin !== "t3code://app" ||
          readReadyDesktopPrimaryOrigin(bridge) !== trustedOrigin
        ) {
          return Promise.resolve(null);
        }

        return Promise.resolve(bridge.getLocalEnvironmentBearerToken()).then((rawToken) => {
          if (isStale(attemptController)) return null;
          const token = typeof rawToken === "string" ? rawToken.trim() : "";
          if (!token) return null;
          const latestBridge = typeof window !== "undefined" ? (window?.desktopBridge ?? null) : null;
          const latestPageOrigin =
            typeof window !== "undefined" && window?.location ? window.location.origin : null;
          if (
            latestPageOrigin !== "t3code://app" ||
            readReadyDesktopPrimaryOrigin(latestBridge) !== trustedOrigin
          ) {
            return null;
          }
          return fetch(url, {
            method: "GET",
            credentials: "omit",
            redirect: "error",
            headers: {
              accept: "application/json",
              Authorization: `Bearer ${token}`,
            },
            ...(attemptController ? { signal: attemptController.signal } : {}),
          });
        });
      };

      const runAttempt = (retryIndex) => {
        if (cancelled || activeKeyRef.current !== expectedKey) return;
        controller = typeof AbortController === "function" ? new AbortController() : null;
        const attemptController = controller;
        try {
          dispatchFetch(attemptController)
            .then((response) => {
              if (isStale(attemptController)) return undefined;
              return response &&
                response.ok &&
                (response.status === undefined || response.status === 200)
                ? response.json()
                : null;
            })
            .then((payload) => {
              if (isStale(attemptController)) return;
              const parsed = parseComposerTurnMetricsResponse(payload, expectedTurnId);
              const isEmpty200 = parsed !== null && !parsed.speed && !parsed.ttft;
              setMetricsState((prev) => {
                if (prev && prev.key === expectedKey) {
                  if (prev.data === null && parsed === null) return prev;
                  if (
                    isEmpty200 &&
                    prev.data &&
                    !prev.data.speed &&
                    !prev.data.ttft &&
                    prev.data.source === parsed.source
                  ) {
                    return prev;
                  }
                }
                return { key: expectedKey, data: parsed };
              });
              if (
                isEmpty200 &&
                retryIndex < retryDelaysMs.length &&
                typeof setTimeout === "function"
              ) {
                const delayMs = retryDelaysMs[retryIndex];
                timerId = setTimeout(() => {
                  timerId = null;
                  runAttempt(retryIndex + 1);
                }, delayMs);
              }
            })
            .catch(() => {
              if (isStale(attemptController)) return;
              setMetricsState((prev) =>
                prev && prev.key === expectedKey && prev.data === null
                  ? prev
                  : { key: expectedKey, data: null },
              );
            });
        } catch {
          if (isStale(attemptController)) return;
          setMetricsState((prev) =>
            prev && prev.key === expectedKey && prev.data === null
              ? prev
              : { key: expectedKey, data: null },
          );
        }
      };

      runAttempt(0);

      return () => {
        cancelled = true;
        clearRetryTimer();
        controller?.abort();
      };
    }, [requestKey, threadId, providerTurnId, hostMode, hostOrigin]);

    const activeTurnMetrics =
      metricsState && metricsState.key === requestKey ? metricsState.data : null;

    const telemetry = describeComposerTelemetry(projection, contextWindow, selection);
    const display =
      isEmbedded || isDraftHero
        ? null
        : formatComposerTelemetryDisplay({ ...telemetry, turnMetrics: activeTurnMetrics }, locale);

    const measureKeys = display
      ? {
          speed: display.speed
            ? `speed:${display.speed.label}|${display.speed.value}|${display.speed.unit}`
            : null,
          ttft: display.ttft ? `ttft:${display.ttft.label}|${display.ttft.value}` : null,
          cache: display.cache ? `cache:${display.cache.label}|${display.cache.value}` : null,
          context: display.context ? `context:${display.context.value}` : null,
        }
      : { speed: null, ttft: null, cache: null, context: null };
    const displaySignature = [
      measureKeys.speed ?? "",
      measureKeys.ttft ?? "",
      measureKeys.cache ?? "",
      measureKeys.context ?? "",
    ].join("|");

    reactApi.useLayoutEffect(() => {
      const el = telemetryRef.current;
      const parent = el?.parentElement ?? null;
      if (!el || !parent || typeof getComputedStyle !== "function") {
        setAvailableWidth((prev) => (prev === null ? prev : null));
        return undefined;
      }

      const recordSegmentWidths = () => {
        if (getComputedStyle(el).display === "none") return false;
        let updated = false;
        for (const child of el.children) {
          const segType =
            child.getAttribute?.("data-composer-speed") === "true"
              ? "speed"
              : child.getAttribute?.("data-composer-ttft") === "true"
                ? "ttft"
                : child.getAttribute?.("data-composer-cache") === "true"
                  ? "cache"
                  : child.getAttribute?.("data-composer-context") === "true"
                    ? "context"
                    : null;
          if (!segType) continue;
          const mKey = measureKeys[segType];
          if (!mKey) continue;
          const width = child.getBoundingClientRect?.().width ?? child.offsetWidth ?? 0;
          if (Number.isFinite(width) && width > 0) {
            const ceilWidth = Math.ceil(width);
            if (segmentWidthsRef.current.get(mKey) !== ceilWidth) {
              segmentWidthsRef.current.set(mKey, ceilWidth);
              updated = true;
            }
          }
        }
        return updated;
      };

      const measure = () => {
        const updated = recordSegmentWidths();
        const nextWidth = measureTelemetryAvailableWidth(parent, el);
        if (nextWidth !== null) {
          setAvailableWidth((prev) => (prev === nextWidth ? prev : nextWidth));
        }
        if (updated && getComputedStyle(el).display !== "none" && el.scrollWidth > el.clientWidth + 1) {
          setMeasureEpoch((epoch) => epoch + 1);
        }
      };

      measure();

      let cleanups = [];
      const bindObservers = () => {
        for (const fn of cleanups) fn();
        cleanups = [];
        const siblings = Array.from(parent.children).filter((child) => child !== el);
        if (typeof observeResizeFn === "function") {
          cleanups.push(observeResizeFn([parent, ...siblings], measure));
        } else if (typeof ResizeObserver === "function") {
          const ro = new ResizeObserver(measure);
          ro.observe(parent);
          for (const sib of siblings) ro.observe(sib);
          cleanups.push(() => ro.disconnect());
        }
      };

      bindObservers();

      let mo = null;
      if (typeof MutationObserver === "function") {
        mo = new MutationObserver((records) => {
          if (records.some((record) => record.target === parent)) {
            bindObservers();
            measure();
          }
        });
        mo.observe(parent, { childList: true });
      }

      return () => {
        for (const fn of cleanups) fn();
        cleanups = [];
        mo?.disconnect();
      };
    }, [displaySignature, measureEpoch]);

    return renderComposerTelemetry(
      jsxApi,
      projection,
      contextWindow,
      isDraftHero,
      isEmbedded,
      locale,
      selection,
      {
        turnMetrics: activeTurnMetrics,
        availableWidth,
        segmentWidths: segmentWidthsRef.current,
        telemetryRef,
      },
    );
  }

  return typeof reactApi.memo === "function" ? reactApi.memo(ComposerTelemetry) : ComposerTelemetry;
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
    '"data-composer-telemetry-collapsed"',
    '"data-composer-speed"',
    '"data-composer-ttft"',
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
    readCompletedTurnIdentity.toString(),
    readCompletedTurn.toString(),
    readValidatedCompletedTurn.toString(),
    describeComposerTurnTarget.toString(),
    describeCacheUsage.toString(),
    describeContextWindow.toString(),
    describeComposerTelemetry.toString(),
    formatCompactTokenCount.toString(),
    formatRateValue.toString(),
    formatTtftDuration.toString(),
    formatSourceName.toString(),
    parseComposerTurnMetricsResponse.toString(),
    normalizeLoopbackHttpOrigin.toString(),
    readReadyDesktopPrimaryOrigin.toString(),
    isSameOriginHost.toString(),
    resolveComposerMetricsHost.toString(),
    formatComposerTelemetryDisplay.toString(),
    estimateSegmentWidth.toString(),
    selectVisibleTelemetrySegments.toString(),
    measureTelemetryAvailableWidth.toString(),
    renderComposerTelemetry.toString(),
    createComposerTelemetryComponent.toString(),
    sameContextWindow.toString(),
    "const ComposerTelemetryView=createComposerTelemetryComponent(",
    "typeof $!==`undefined`?$:null,",
    "typeof Z!==`undefined`?Z:null,",
    "typeof yx===`function`?yx:null",
    ");",
    "function readLocale(){",
    "const active=(typeof es===`function`?es():``)||(typeof document!==`undefined`?document.documentElement?.lang:``)||`en`;",
    "return String(active);",
    "}",
    "function renderComposerTelemetryNode(jsxApi,projection,contextWindow,isDraftHero,isEmbedded,locale,selection,host){",
    "if(isEmbedded||isDraftHero)return null;",
    "const telemetry=describeComposerTelemetry(projection,contextWindow,selection);",
    "const metricsHost=host?.metricsHost??(host?.sameOrigin===true?{mode:`same-origin-cookie`,origin:null,key:`same-origin`}:null);",
    "const canFetchTurnMetrics=metricsHost!==null&&describeComposerTurnTarget(projection,selection)!==null;",
    "if(!telemetry.speed&&!telemetry.cache&&!telemetry.context&&(!ComposerTelemetryView||!canFetchTurnMetrics))return null;",
    "if(ComposerTelemetryView){",
    "return jsxApi.jsx(ComposerTelemetryView,{projection,contextWindow,isDraftHero,isEmbedded,locale,selection,environmentId:host?.environmentId??null,sameOrigin:metricsHost?.mode===`same-origin-cookie`,metricsHost});",
    "}",
    "return renderComposerTelemetry(jsxApi,projection,contextWindow,isDraftHero,isEmbedded,locale,selection);",
    "}",
    "return{readLocale,isSameOriginHost,resolveComposerMetricsHost,renderComposerTelemetry,renderComposerTelemetryNode,sameContextWindow};",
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
    "let __csEnvId=Zr?.environmentId??(typeof i!==`undefined`?i:null)??(typeof cs!==`undefined`?cs:null)??null;",
    "let __csEnvPres=__csEnvId!=null&&typeof ce!==`undefined`&&ce?.get?(ce.get(__csEnvId)??null):null;",
    "let __csPrep=__csEnvId!=null&&typeof ss===`function`?ss(__csEnvId):null;",
    "let __csPrimaryEnvId=typeof K!==`undefined`?(K?.environmentId??null):null;",
    "let __csPresTarget=__csEnvPres?.entry?.target??(typeof K!==`undefined`&&K?.environmentId===__csEnvId?(K?.entry?.target??null):null);",
    "let __csPresHttpBaseUrl=__csPresTarget?._tag===`PrimaryConnectionTarget`?(__csPresTarget.httpBaseUrl??null):null;",
    "let __csPresTargetTag=__csPresTarget?._tag??null;",
    "let __csHttpBaseUrl=__csPrep?.httpBaseUrl??__csPresHttpBaseUrl??null;",
    "let __csTargetTag=__csPrep?.target?._tag??__csPresTargetTag??null;",
    "let __csHost=__t3ComposerTelemetryRuntime.resolveComposerMetricsHost({environmentId:typeof i!==`undefined`?i:null,threadEnvironmentId:Zr?.environmentId??null,primaryEnvironmentId:__csPrimaryEnvId,httpBaseUrl:__csHttpBaseUrl,presentationHttpBaseUrl:__csPresHttpBaseUrl,targetTag:__csTargetTag,presentationTargetTag:__csPresTargetTag});",
    "let __csHostKey=__csHost?__csHost.key:null;",
    "let __csChanged=t[831]!==q||!__t3ComposerTelemetryRuntime.sameContextWindow(t[832],vl)||t[833]!==Su||t[834]!==h||t[835]!==__csLoc||t[836]!==__csInst||t[837]!==__csMod||t[838]!==__csDrv||t[839]!==__csMods||t[840]!==__csEnvId||t[841]!==__csHostKey;",
    "if(__csChanged){t[842]=__t3ComposerTelemetryRuntime.renderComposerTelemetryNode($,q,vl,Su,h,__csLoc,{instanceId:__csInst,model:__csMod,driver:__csDrv,models:__csMods},{environmentId:__csEnvId,sameOrigin:__csHost?.mode===`same-origin-cookie`,metricsHost:__csHost});t[831]=q;t[832]=vl;t[833]=Su;t[834]=h;t[835]=__csLoc;t[836]=__csInst;t[837]=__csMod;t[838]=__csDrv;t[839]=__csMods;t[840]=__csEnvId;t[841]=__csHostKey;}",
    "let __csNode=t[842];",
  ].join("");

  const replacements = [
    [HEADER_ANCHOR, HEADER_ANCHOR.replace("function lK(e){", () => `${injectedHelpers}\nfunction lK(e){`).replace("(0,Q.c)(831)", "(0,Q.c)(843)"), "ChatView header"],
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

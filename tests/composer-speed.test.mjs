import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import test, { describe } from "node:test";
import vm from "node:vm";

import {
  applyComposerSpeedBundlePatch,
  areEquivalentModels,
  describeCompletedRate,
  describeComposerTelemetry,
  EXPECTED_THREAD_ROUTE_VIEW_SHA256,
  formatComposerSpeedDisplay,
  formatComposerTelemetryDisplay,
  normalizeModelIdentifier,
} from "../ui/composer-speed.mjs";

function utc(ms) {
  return { _tag: "Utc", epochMilliseconds: ms };
}

function makeProjection({
  threadId = "thread-1",
  activeProviderThreadId = "pt-1",
  providerInstanceId = "codex",
  driver = providerInstanceId,
  model = "gpt-5.4",
  lineage = { parentThreadId: null, relationshipToParent: null, rootThreadId: threadId },
  providerThreads = [
    {
      id: activeProviderThreadId,
      driver,
      providerInstanceId,
      appThreadId: threadId,
      ownerNodeId: null,
      status: "idle",
    },
  ],
  runs = [],
  attempts = [],
  nodes = [],
  providerTurns = [],
} = {}) {
  return {
    thread: {
      id: threadId,
      activeProviderThreadId,
      providerInstanceId,
      modelSelection: { instanceId: providerInstanceId, model },
      lineage,
    },
    providerThreads,
    runs,
    attempts,
    nodes,
    providerTurns,
  };
}

function makeCompletedTurnProjection({
  providerInstanceId = "codex",
  driver = providerInstanceId,
  model = "gpt-5.4",
  turnModel,
  usageModels,
  outputTokens = 340,
  startedAt = utc(1_700_000_000_000),
  completedAt = utc(1_700_000_005_000),
  usageStatus = "complete",
  hasSubagents = false,
  runStatus = "completed",
  turnStatus = "completed",
  localCommand,
  usageScope = "main_agent",
} = {}) {
  return makeProjection({
    providerInstanceId,
    driver,
    model,
    runs: [
      {
        id: "run-1",
        threadId: "thread-1",
        ordinal: 1,
        providerInstanceId,
        modelSelection: { instanceId: providerInstanceId, model },
        providerThreadId: "pt-1",
        rootNodeId: "node-root-1",
        activeAttemptId: "att-1",
        status: runStatus,
      },
    ],
    attempts: [
      {
        id: "att-1",
        runId: "run-1",
        attemptOrdinal: 1,
        rootNodeId: "node-root-1",
        providerInstanceId,
        providerThreadId: "pt-1",
        providerTurnId: "turn-1",
        status: turnStatus === "completed" ? "completed" : turnStatus,
      },
    ],
    nodes: [
      {
        id: "node-root-1",
        threadId: "thread-1",
        runId: "run-1",
        parentNodeId: null,
        rootNodeId: "node-root-1",
        kind: "root_turn",
        status: turnStatus,
        countsForRun: true,
        providerThreadId: "pt-1",
        providerTurnId: "turn-1",
      },
    ],
    providerTurns: [
      {
        id: "turn-1",
        providerThreadId: "pt-1",
        nodeId: "node-root-1",
        runAttemptId: "att-1",
        ordinal: 1,
        status: turnStatus,
        startedAt,
        completedAt,
        ...(turnModel === undefined ? {} : { model: turnModel }),
        turnTokenUsage: {
          usageScope,
          usageStatus,
          hasSubagents,
          inputTokens: 1000,
          outputTokens,
          ...(localCommand === undefined ? {} : { localCommand }),
          ...(usageModels === undefined ? {} : { models: usageModels }),
        },
      },
    ],
  });
}

describe("describeCompletedRate", () => {
  test("computes unrounded tok/s for Codex with Effect DateTime.Utc epochMilliseconds", () => {
    const projection = makeCompletedTurnProjection({
      providerInstanceId: "codex",
      model: "gpt-5.4",
      outputTokens: 342,
      startedAt: utc(1_700_000_000_000),
      completedAt: utc(1_700_000_005_000),
    });
    assert.equal(describeCompletedRate(projection), 68.4);
  });

  test("computes unrounded tok/s for Antigravity including waiting post-turn drain", () => {
    const projection = makeCompletedTurnProjection({
      providerInstanceId: "antigravity",
      model: "antigravity-default",
      outputTokens: 250,
      startedAt: utc(1_700_000_010_000),
      completedAt: utc(1_700_000_012_500),
      runStatus: "waiting",
      turnStatus: "completed",
    });
    assert.equal(describeCompletedRate(projection), 100);
  });

  test("supports epochMillis and ISO timestamp representations", () => {
    const withEpochMillis = makeCompletedTurnProjection({
      startedAt: { epochMillis: 10_000 },
      completedAt: { epochMillis: 12_000 },
      outputTokens: 150,
    });
    assert.equal(describeCompletedRate(withEpochMillis), 75);

    const withIso = makeCompletedTurnProjection({
      startedAt: "2026-01-15T12:00:00.000Z",
      completedAt: "2026-01-15T12:00:04.000Z",
      outputTokens: 120,
    });
    assert.equal(describeCompletedRate(withIso), 30);
  });

  test("keeps showing previous completed turn rate while a new turn is running on same provider/model", () => {
    const projection = makeProjection({
      providerInstanceId: "antigravity",
      model: "gemini-3-pro",
      runs: [
        {
          id: "run-1",
          threadId: "thread-1",
          ordinal: 1,
          providerInstanceId: "antigravity",
          modelSelection: { instanceId: "antigravity", model: "gemini-3-pro" },
          providerThreadId: "pt-1",
          rootNodeId: "node-1",
          activeAttemptId: "att-1",
          status: "completed",
        },
        {
          id: "run-2",
          threadId: "thread-1",
          ordinal: 2,
          providerInstanceId: "antigravity",
          modelSelection: { instanceId: "antigravity", model: "gemini-3-pro" },
          providerThreadId: "pt-1",
          rootNodeId: "node-2",
          activeAttemptId: "att-2",
          status: "running",
        },
      ],
      attempts: [
        {
          id: "att-1",
          runId: "run-1",
          rootNodeId: "node-1",
          providerThreadId: "pt-1",
          status: "completed",
        },
        {
          id: "att-2",
          runId: "run-2",
          rootNodeId: "node-2",
          providerThreadId: "pt-1",
          status: "running",
        },
      ],
      nodes: [
        {
          id: "node-1",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-1",
          kind: "root_turn",
          countsForRun: true,
        },
        {
          id: "node-2",
          threadId: "thread-1",
          runId: "run-2",
          parentNodeId: null,
          rootNodeId: "node-2",
          kind: "root_turn",
          countsForRun: true,
        },
      ],
      providerTurns: [
        {
          id: "turn-1",
          providerThreadId: "pt-1",
          nodeId: "node-1",
          runAttemptId: "att-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc(1000),
          completedAt: utc(3000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 140,
          },
        },
        {
          id: "turn-2",
          providerThreadId: "pt-1",
          nodeId: "node-2",
          runAttemptId: "att-2",
          ordinal: 2,
          status: "running",
          startedAt: utc(4000),
          completedAt: null,
        },
      ],
    });
    assert.equal(describeCompletedRate(projection), 70);
  });

  test("returns null for missing, partial, unavailable, localCommand, zero-duration, or abnormal inputs", () => {
    assert.equal(describeCompletedRate(null), null);
    assert.equal(describeCompletedRate(undefined), null);
    assert.equal(describeCompletedRate({}), null);
    assert.equal(
      describeCompletedRate(makeProjection({ activeProviderThreadId: null })),
      null,
    );
    assert.equal(
      describeCompletedRate(makeCompletedTurnProjection({ usageStatus: "partial" })),
      null,
    );
    assert.equal(
      describeCompletedRate(makeCompletedTurnProjection({ usageStatus: "unavailable" })),
      null,
    );
    assert.equal(
      describeCompletedRate(makeCompletedTurnProjection({ outputTokens: 0 })),
      null,
    );
    assert.equal(
      describeCompletedRate(makeCompletedTurnProjection({ outputTokens: Number.NaN })),
      null,
    );
    assert.equal(
      describeCompletedRate(makeCompletedTurnProjection({ localCommand: true })),
      null,
    );
    assert.equal(
      describeCompletedRate(makeCompletedTurnProjection({ usageScope: "subagent" })),
      null,
    );
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({ startedAt: utc(5000), completedAt: utc(5000) }),
      ),
      null,
    );
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({ startedAt: utc(6000), completedAt: utc(5000) }),
      ),
      null,
    );
    assert.equal(
      describeCompletedRate(makeCompletedTurnProjection({ completedAt: null })),
      null,
    );
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({ runStatus: "interrupted", turnStatus: "interrupted" }),
      ),
      null,
    );
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({ runStatus: "failed", turnStatus: "failed" }),
      ),
      null,
    );
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({ runStatus: "cancelled", turnStatus: "cancelled" }),
      ),
      null,
    );
  });

  test("hides rate when latest terminated turn failed/interrupted/unavailable even if earlier turn succeeded", () => {
    for (const badLatest of [
      { runStatus: "interrupted", turnStatus: "interrupted", usageStatus: "partial" },
      { runStatus: "failed", turnStatus: "failed", usageStatus: "unavailable" },
      { runStatus: "completed", turnStatus: "completed", usageStatus: "unavailable" },
      { runStatus: "completed", turnStatus: "completed", usageStatus: "partial" },
    ]) {
      const projection = makeProjection({
        runs: [
          {
            id: "run-1",
            threadId: "thread-1",
            ordinal: 1,
            providerInstanceId: "codex",
            modelSelection: { instanceId: "codex", model: "gpt-5.4" },
            providerThreadId: "pt-1",
            rootNodeId: "node-1",
            activeAttemptId: "att-1",
            status: "completed",
          },
          {
            id: "run-2",
            threadId: "thread-1",
            ordinal: 2,
            providerInstanceId: "codex",
            modelSelection: { instanceId: "codex", model: "gpt-5.4" },
            providerThreadId: "pt-1",
            rootNodeId: "node-2",
            activeAttemptId: "att-2",
            status: badLatest.runStatus,
          },
        ],
        attempts: [
          {
            id: "att-1",
            runId: "run-1",
            rootNodeId: "node-1",
            providerThreadId: "pt-1",
            status: "completed",
          },
          {
            id: "att-2",
            runId: "run-2",
            rootNodeId: "node-2",
            providerThreadId: "pt-1",
            status: badLatest.turnStatus,
          },
        ],
        nodes: [
          {
            id: "node-1",
            threadId: "thread-1",
            runId: "run-1",
            parentNodeId: null,
            rootNodeId: "node-1",
            kind: "root_turn",
            countsForRun: true,
          },
          {
            id: "node-2",
            threadId: "thread-1",
            runId: "run-2",
            parentNodeId: null,
            rootNodeId: "node-2",
            kind: "root_turn",
            countsForRun: true,
          },
        ],
        providerTurns: [
          {
            id: "turn-1",
            providerThreadId: "pt-1",
            nodeId: "node-1",
            runAttemptId: "att-1",
            ordinal: 1,
            status: "completed",
            startedAt: utc(1000),
            completedAt: utc(3000),
            turnTokenUsage: {
              usageScope: "main_agent",
              usageStatus: "complete",
              hasSubagents: false,
              inputTokens: 100,
              outputTokens: 200,
            },
          },
          {
            id: "turn-2",
            providerThreadId: "pt-1",
            nodeId: "node-2",
            runAttemptId: "att-2",
            ordinal: 2,
            status: badLatest.turnStatus,
            startedAt: utc(4000),
            completedAt: utc(6000),
            turnTokenUsage: {
              usageScope: "main_agent",
              usageStatus: badLatest.usageStatus,
              hasSubagents: false,
              inputTokens: 50,
              outputTokens: 60,
            },
          },
        ],
      });
      assert.equal(describeCompletedRate(projection), null);
    }

    const earlyFailureProjection = makeProjection({
      runs: [
        {
          id: "run-1",
          threadId: "thread-1",
          ordinal: 1,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "gpt-5.4" },
          providerThreadId: "pt-1",
          rootNodeId: "node-1",
          activeAttemptId: "att-1",
          status: "completed",
        },
        {
          id: "run-2",
          threadId: "thread-1",
          ordinal: 2,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "gpt-5.4" },
          providerThreadId: null,
          rootNodeId: "node-2",
          activeAttemptId: "att-2",
          status: "failed",
        },
      ],
      attempts: [
        {
          id: "att-1",
          runId: "run-1",
          rootNodeId: "node-1",
          providerThreadId: "pt-1",
          status: "completed",
        },
      ],
      nodes: [
        {
          id: "node-1",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-1",
          kind: "root_turn",
          countsForRun: true,
        },
      ],
      providerTurns: [
        {
          id: "turn-1",
          providerThreadId: "pt-1",
          nodeId: "node-1",
          runAttemptId: "att-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc(1000),
          completedAt: utc(3000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 200,
          },
        },
      ],
    });
    assert.equal(describeCompletedRate(earlyFailureProjection), null);
  });

  test("ignores rolled-back runs and falls back to remaining latest completed run", () => {
    const projection = makeProjection({
      runs: [
        {
          id: "run-1",
          threadId: "thread-1",
          ordinal: 1,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "gpt-5.4" },
          providerThreadId: "pt-1",
          rootNodeId: "node-1",
          activeAttemptId: "att-1",
          status: "completed",
        },
        {
          id: "run-2",
          threadId: "thread-1",
          ordinal: 2,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "gpt-5.4" },
          providerThreadId: "pt-1",
          rootNodeId: "node-2",
          activeAttemptId: "att-2",
          status: "rolled_back",
        },
      ],
      attempts: [
        {
          id: "att-1",
          runId: "run-1",
          rootNodeId: "node-1",
          providerThreadId: "pt-1",
          status: "completed",
        },
        {
          id: "att-2",
          runId: "run-2",
          rootNodeId: "node-2",
          providerThreadId: "pt-1",
          status: "completed",
        },
      ],
      nodes: [
        {
          id: "node-1",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-1",
          kind: "root_turn",
          countsForRun: true,
        },
        {
          id: "node-2",
          threadId: "thread-1",
          runId: "run-2",
          parentNodeId: null,
          rootNodeId: "node-2",
          kind: "root_turn",
          countsForRun: true,
        },
      ],
      providerTurns: [
        {
          id: "turn-1",
          providerThreadId: "pt-1",
          nodeId: "node-1",
          runAttemptId: "att-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc(1000),
          completedAt: utc(3000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 160,
          },
        },
        {
          id: "turn-2",
          providerThreadId: "pt-1",
          nodeId: "node-2",
          runAttemptId: "att-2",
          ordinal: 2,
          status: "completed",
          startedAt: utc(4000),
          completedAt: utc(5000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 999,
          },
        },
      ],
    });
    assert.equal(describeCompletedRate(projection), 80);
  });

  test("returns null when switching thread, provider, model, /clear, or local composer selection (P1)", () => {
    const base = makeCompletedTurnProjection({
      providerInstanceId: "codex",
      model: "gpt-5.4",
    });
    assert.equal(describeCompletedRate(base), 68);

    // P1: Local composer draft selection overrides unchanged server projection
    assert.equal(
      describeCompletedRate(base, { instanceId: "antigravity", model: "antigravity-default" }),
      null,
    );
    assert.equal(
      describeCompletedRate(base, { instanceId: "antigravity", model: null }),
      null,
    );
    assert.equal(
      describeCompletedRate(base, { instanceId: "codex", model: "gpt-5.4-mini" }),
      null,
    );
    assert.equal(
      describeCompletedRate(base, {
        modelSelection: { instanceId: "codex", model: "gpt-5.4" },
      }),
      68,
    );

    // Server-side switch provider before next send
    const switchedProvider = {
      ...base,
      thread: {
        ...base.thread,
        providerInstanceId: "antigravity",
        modelSelection: { instanceId: "antigravity", model: "antigravity-default" },
      },
    };
    assert.equal(describeCompletedRate(switchedProvider), null);

    // Server-side switch model on same provider
    const switchedModel = {
      ...base,
      thread: {
        ...base.thread,
        modelSelection: { instanceId: "codex", model: "gpt-5.4-mini" },
      },
    };
    assert.equal(describeCompletedRate(switchedModel), null);

    // Switch activeProviderThreadId (/clear)
    const clearedSession = {
      ...base,
      thread: {
        ...base.thread,
        activeProviderThreadId: "pt-2",
      },
      providerThreads: [
        ...base.providerThreads,
        {
          id: "pt-2",
          driver: "codex",
          providerInstanceId: "codex",
          appThreadId: "thread-1",
          ownerNodeId: null,
          status: "idle",
        },
      ],
    };
    assert.equal(describeCompletedRate(clearedSession), null);

    // Switch to another empty thread
    assert.equal(
      describeCompletedRate(makeProjection({ threadId: "thread-2", activeProviderThreadId: null })),
      null,
    );

    // Options-only normalization must NOT invalidate matching model
    const optionsUpdated = {
      ...base,
      thread: {
        ...base.thread,
        modelSelection: {
          instanceId: "codex",
          model: "gpt-5.4",
          options: [{ id: "reasoningEffort", value: "high" }],
        },
      },
    };
    assert.equal(describeCompletedRate(optionsUpdated), 68);
  });

  test("hides rerouted turns when turn.model or turnTokenUsage.models mismatches requested model, and keeps equivalent alias matches (P2)", () => {
    // Turn 1: requested model-alpha, rerouted by server to model-beta -> MUST hide
    const reroutedFirstTurn = makeProjection({
      providerInstanceId: "codex",
      model: "model-alpha",
      runs: [
        {
          id: "run-1",
          threadId: "thread-1",
          ordinal: 1,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "model-alpha" },
          providerThreadId: "pt-1",
          rootNodeId: "node-1",
          activeAttemptId: "att-1",
          status: "completed",
        },
      ],
      attempts: [
        {
          id: "att-1",
          runId: "run-1",
          rootNodeId: "node-1",
          providerThreadId: "pt-1",
          status: "completed",
        },
      ],
      nodes: [
        {
          id: "node-1",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-1",
          kind: "root_turn",
          countsForRun: true,
        },
      ],
      providerTurns: [
        {
          id: "turn-1",
          providerThreadId: "pt-1",
          nodeId: "node-1",
          runAttemptId: "att-1",
          ordinal: 1,
          status: "completed",
          model: "model-beta",
          startedAt: utc(1_700_000_100_000),
          completedAt: utc(1_700_000_105_000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 20_000,
            cachedInputTokens: 6_000,
            outputTokens: 80,
            models: ["model-beta"],
          },
        },
      ],
    });
    assert.equal(describeCompletedRate(reroutedFirstTurn), null);

    // Mismatch reported only on turn.model (without usage.models) -> still hidden
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({
          model: "model-alpha",
          turnModel: "model-beta",
        }),
      ),
      null,
    );

    // Mismatch reported only in usage.models (without turn.model) -> still hidden
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({
          model: "model-alpha",
          usageModels: ["model-beta"],
        }),
      ),
      null,
    );

    // Mixed executed models in usage.models -> hidden
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({
          model: "gpt-5.4",
          usageModels: ["gpt-5.4", "gpt-5.4-mini"],
        }),
      ),
      null,
    );

    // Turn 2 after a rerouted turn: no executed model reported (unknown, not a known mismatch) -> shown
    const rerouteFixtureSecondTurn = {
      ...reroutedFirstTurn,
      runs: [
        ...reroutedFirstTurn.runs,
        {
          id: "run-2",
          threadId: "thread-1",
          ordinal: 2,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "model-alpha" },
          providerThreadId: "pt-1",
          rootNodeId: "node-2",
          activeAttemptId: "att-2",
          status: "completed",
        },
      ],
      attempts: [
        ...reroutedFirstTurn.attempts,
        {
          id: "att-2",
          runId: "run-2",
          rootNodeId: "node-2",
          providerThreadId: "pt-1",
          status: "completed",
        },
      ],
      nodes: [
        ...reroutedFirstTurn.nodes,
        {
          id: "node-2",
          threadId: "thread-1",
          runId: "run-2",
          parentNodeId: null,
          rootNodeId: "node-2",
          kind: "root_turn",
          countsForRun: true,
        },
      ],
      providerTurns: [
        ...reroutedFirstTurn.providerTurns,
        {
          id: "turn-2",
          providerThreadId: "pt-1",
          nodeId: "node-2",
          runAttemptId: "att-2",
          ordinal: 2,
          status: "completed",
          startedAt: utc(1_700_000_105_000),
          completedAt: utc(1_700_000_107_000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 25_000,
            cachedInputTokens: 20_000,
            outputTokens: 120,
          },
        },
      ],
    };
    assert.equal(describeCompletedRate(rerouteFixtureSecondTurn), 60);

    // Equivalent aliases show normally:
    // 1. Codex slug alias ("gpt-5-codex" <-> "gpt-5.4")
    const codexAliasProj = makeCompletedTurnProjection({
      providerInstanceId: "codex",
      model: "gpt-5-codex",
      turnModel: "gpt-5.4",
      usageModels: ["gpt-5.4"],
      outputTokens: 300,
    });
    assert.equal(describeCompletedRate(codexAliasProj), 60);

    // 2. Claude alias + dated snapshot + [1m] + vendor prefix
    const claudeAliasProj = makeCompletedTurnProjection({
      providerInstanceId: "claude",
      driver: "claudeAgent",
      model: "opus-4.6",
      turnModel: "claude-opus-4-6",
      usageModels: ["anthropic/claude-opus-4-6-20251117", "claude-opus-4-6[1m]"],
      outputTokens: 250,
    });
    assert.equal(describeCompletedRate(claudeAliasProj), 50);

    // 3. Antigravity default alias via live provider catalog
    const agyCatalogModels = [{ slug: "gemini-3-pro", aliases: ["antigravity-default"] }];
    const agyAliasProj = makeCompletedTurnProjection({
      providerInstanceId: "antigravity",
      driver: "antigravity",
      model: "antigravity-default",
      turnModel: "gemini-3-pro",
      outputTokens: 400,
    });
    assert.equal(
      describeCompletedRate(agyAliasProj, {
        instanceId: "antigravity",
        model: "antigravity-default",
        driver: "antigravity",
        models: agyCatalogModels,
      }),
      80,
    );
    // Antigravity rerouted to a different model still hides even with catalog present
    const agyReroutedProj = makeCompletedTurnProjection({
      providerInstanceId: "antigravity",
      driver: "antigravity",
      model: "antigravity-default",
      turnModel: "claude-sonnet-4-6",
      outputTokens: 400,
    });
    assert.equal(
      describeCompletedRate(agyReroutedProj, {
        instanceId: "antigravity",
        model: "antigravity-default",
        driver: "antigravity",
        models: agyCatalogModels,
      }),
      null,
    );

    // 4. Custom & namespaced models preserve path namespace, date suffixes, and case; only trim whitespace
    const teamAProj = makeCompletedTurnProjection({
      providerInstanceId: "codex",
      model: "team-a/gpt-5.4",
      turnModel: "team-a/gpt-5.4",
      outputTokens: 340,
    });
    assert.equal(describeCompletedRate(teamAProj), 68);
    // Same custom ID with surrounding whitespace stays valid
    assert.equal(
      describeCompletedRate(teamAProj, { instanceId: "codex", model: "  team-a/gpt-5.4  " }),
      68,
    );
    // Switching local draft from team-a/gpt-5.4 to team-b/gpt-5.4 on same Codex provider hides rate
    assert.equal(
      describeCompletedRate(teamAProj, { instanceId: "codex", model: "team-b/gpt-5.4" }),
      null,
    );
    // Execution reroute from team-a/gpt-5.4 to team-b/gpt-5.4 hides rate
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({
          providerInstanceId: "codex",
          model: "team-a/gpt-5.4",
          turnModel: "team-b/gpt-5.4",
          usageModels: ["team-b/gpt-5.4"],
        }),
      ),
      null,
    );
    // Custom IDs with different dates or casing never collapse
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({
          providerInstanceId: "codex",
          model: "my-custom-20260101",
          turnModel: "my-custom-20260202",
        }),
      ),
      null,
    );
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({
          providerInstanceId: "codex",
          model: "Team-A/Model",
          turnModel: "team-a/model",
        }),
      ),
      null,
    );
    // Custom catalog entry (isCustom: true) must NOT expand aliases
    assert.equal(
      describeCompletedRate(
        makeCompletedTurnProjection({
          providerInstanceId: "codex",
          model: "gpt-5-codex",
          turnModel: "gpt-5.4",
        }),
        {
          instanceId: "codex",
          model: "gpt-5-codex",
          driver: "codex",
          models: [{ slug: "gpt-5-codex", isCustom: true }],
        },
      ),
      null,
    );
  });

  test("filters out subagent provider threads, subagent child threads, and subagent turns", () => {
    const parentWithSubagent = makeProjection({
      providerThreads: [
        {
          id: "pt-1",
          driver: "codex",
          providerInstanceId: "codex",
          appThreadId: "thread-1",
          ownerNodeId: null,
          status: "idle",
        },
        {
          id: "pt-sub",
          driver: "codex",
          providerInstanceId: "codex",
          appThreadId: "thread-child",
          ownerNodeId: "node-subagent",
          status: "idle",
        },
      ],
      runs: [
        {
          id: "run-1",
          threadId: "thread-1",
          ordinal: 1,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "gpt-5.4" },
          providerThreadId: "pt-1",
          rootNodeId: "node-root-1",
          activeAttemptId: "att-1",
          status: "completed",
        },
      ],
      attempts: [
        {
          id: "att-1",
          runId: "run-1",
          rootNodeId: "node-root-1",
          providerThreadId: "pt-1",
          status: "completed",
        },
      ],
      nodes: [
        {
          id: "node-root-1",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-root-1",
          kind: "root_turn",
          countsForRun: true,
        },
        {
          id: "node-subagent",
          threadId: "thread-1",
          runId: null,
          parentNodeId: "node-root-1",
          rootNodeId: "node-root-1",
          kind: "subagent",
          countsForRun: false,
        },
        {
          id: "node-subagent-root",
          threadId: "thread-1",
          runId: null,
          parentNodeId: null,
          rootNodeId: "node-root-1",
          kind: "root_turn",
          countsForRun: false,
        },
      ],
      providerTurns: [
        {
          id: "turn-main",
          providerThreadId: "pt-1",
          nodeId: "node-root-1",
          runAttemptId: "att-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc(1000),
          completedAt: utc(5000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: true,
            inputTokens: 500,
            outputTokens: 200,
          },
        },
        {
          id: "turn-sub-1",
          providerThreadId: "pt-sub",
          nodeId: "node-subagent-root",
          runAttemptId: null,
          ordinal: 99,
          status: "completed",
          startedAt: utc(2000),
          completedAt: utc(3000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 5000,
          },
        },
        {
          id: "turn-sub-2",
          providerThreadId: "pt-1",
          nodeId: "node-subagent-root",
          runAttemptId: null,
          ordinal: 100,
          status: "completed",
          startedAt: utc(2000),
          completedAt: utc(3000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 9000,
          },
        },
      ],
    });
    assert.equal(describeCompletedRate(parentWithSubagent), 50);

    const childThread = makeProjection({
      threadId: "thread-child",
      activeProviderThreadId: "pt-sub",
      lineage: {
        parentThreadId: "thread-1",
        relationshipToParent: "subagent",
        rootThreadId: "thread-1",
      },
      providerThreads: [
        {
          id: "pt-sub",
          driver: "codex",
          providerInstanceId: "codex",
          appThreadId: "thread-child",
          ownerNodeId: null,
          status: "idle",
        },
      ],
      runs: [],
      nodes: [
        {
          id: "node-sub-root",
          threadId: "thread-child",
          runId: null,
          parentNodeId: null,
          rootNodeId: "node-sub-root",
          kind: "root_turn",
          countsForRun: false,
        },
      ],
      providerTurns: [
        {
          id: "turn-sub",
          providerThreadId: "pt-sub",
          nodeId: "node-sub-root",
          runAttemptId: null,
          ordinal: 1,
          status: "completed",
          startedAt: utc(1000),
          completedAt: utc(2000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 10,
            outputTokens: 80,
          },
        },
      ],
    });
    assert.equal(describeCompletedRate(childThread), null);
  });

  test("handles retries and superseded attempts without borrowing superseded attempt numbers", () => {
    const retried = makeProjection({
      runs: [
        {
          id: "run-1",
          threadId: "thread-1",
          ordinal: 1,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "gpt-5.4" },
          providerThreadId: "pt-1",
          rootNodeId: "node-root-2",
          activeAttemptId: "att-2",
          status: "completed",
        },
      ],
      attempts: [
        {
          id: "att-1",
          runId: "run-1",
          attemptOrdinal: 1,
          rootNodeId: "node-root-1",
          providerThreadId: "pt-1",
          status: "superseded",
        },
        {
          id: "att-2",
          runId: "run-1",
          attemptOrdinal: 2,
          rootNodeId: "node-root-2",
          providerThreadId: "pt-1",
          status: "completed",
        },
      ],
      nodes: [
        {
          id: "node-root-1",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-root-1",
          kind: "root_turn",
          countsForRun: true,
        },
        {
          id: "node-root-2",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-root-2",
          kind: "root_turn",
          countsForRun: true,
        },
      ],
      providerTurns: [
        {
          id: "turn-superseded",
          providerThreadId: "pt-1",
          nodeId: "node-root-1",
          runAttemptId: "att-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc(1000),
          completedAt: utc(2000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 500,
          },
        },
        {
          id: "turn-active",
          providerThreadId: "pt-1",
          nodeId: "node-root-2",
          runAttemptId: "att-2",
          ordinal: 2,
          status: "completed",
          startedAt: utc(3000),
          completedAt: utc(7000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 100,
            outputTokens: 160,
          },
        },
      ],
    });
    assert.equal(describeCompletedRate(retried), 40);

    const retryRunning = {
      ...retried,
      runs: [{ ...retried.runs[0], status: "running" }],
      attempts: [
        retried.attempts[0],
        { ...retried.attempts[1], status: "running" },
      ],
      providerTurns: [
        retried.providerTurns[0],
        {
          ...retried.providerTurns[1],
          status: "running",
          completedAt: null,
          turnTokenUsage: undefined,
        },
      ],
    };
    assert.equal(describeCompletedRate(retryRunning), null);
  });

  test("picks highest ordinal native turn within a multi-turn Codex goal attempt", () => {
    const goalProjection = makeProjection({
      runs: [
        {
          id: "run-1",
          threadId: "thread-1",
          ordinal: 1,
          providerInstanceId: "codex",
          modelSelection: { instanceId: "codex", model: "gpt-5.4" },
          providerThreadId: "pt-1",
          rootNodeId: "node-1",
          activeAttemptId: "att-1",
          status: "completed",
        },
      ],
      attempts: [
        {
          id: "att-1",
          runId: "run-1",
          rootNodeId: "node-1",
          providerThreadId: "pt-1",
          status: "completed",
        },
      ],
      nodes: [
        {
          id: "node-1",
          threadId: "thread-1",
          runId: "run-1",
          parentNodeId: null,
          rootNodeId: "node-1",
          kind: "root_turn",
          countsForRun: true,
        },
      ],
      providerTurns: [
        {
          id: "turn-1",
          providerThreadId: "pt-1",
          nodeId: "node-1",
          runAttemptId: "att-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc(1000),
          completedAt: utc(2000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 10,
            outputTokens: 20,
          },
        },
        {
          id: "turn-2",
          providerThreadId: "pt-1",
          nodeId: "node-1",
          runAttemptId: "att-1",
          ordinal: 2,
          status: "completed",
          startedAt: utc(3000),
          completedAt: utc(5000),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 50,
            outputTokens: 180,
          },
        },
      ],
    });
    assert.equal(describeCompletedRate(goalProjection), 90);
  });
});

describe("model equivalence & display formatting helpers", () => {
  test("normalizes known aliases while separating distinct and custom namespaced models", () => {
    assert.equal(normalizeModelIdentifier("5.4", "codex"), "gpt-5.4");
    assert.equal(areEquivalentModels("gpt-5-codex", "gpt-5.4", "codex"), true);
    assert.equal(areEquivalentModels("model-alpha", "model-beta", "codex"), false);
    assert.equal(
      areEquivalentModels("opus-4.6", "claude-opus-4-6-20251117", "claudeAgent"),
      true,
    );
    assert.equal(normalizeModelIdentifier("  team-a/gpt-5.4  ", "codex"), "team-a/gpt-5.4");
    assert.equal(areEquivalentModels("team-a/gpt-5.4", "team-b/gpt-5.4", "codex"), false);
    assert.equal(areEquivalentModels("team-a/gpt-5.4", "gpt-5.4", "codex"), false);
    assert.equal(areEquivalentModels("my-model-20260101", "my-model-20260202", "codex"), false);
    assert.equal(areEquivalentModels("Team-A/Model", "team-a/model", "codex"), false);
  });

  test("uses static aliases only for their own driver", () => {
    const requested = "claude-opus-4-6-20260101";
    const reported = "claude-opus-4-6-20260202";
    const projection = makeCompletedTurnProjection({
      providerInstanceId: "antigravity",
      model: requested,
      turnModel: reported,
      usageModels: [reported],
    });
    assert.equal(describeCompletedRate(projection), null);
    assert.equal(areEquivalentModels("5.4", "gpt-5.4", "antigravity"), false);
    assert.equal(areEquivalentModels("gpt-5-codex", "gpt-5.4", undefined), false);
    assert.equal(areEquivalentModels(requested, reported, "claudeAgent"), true);
  });

  test("formats Chinese and English single-line copy with explicit whole-turn basis", () => {
    const zh = formatComposerSpeedDisplay(68.4, "zh");
    assert.equal(zh.text, "上一轮 · ≈ 68 tok/s（整轮均值）");
    assert.match(zh.text, /整轮/);

    const en = formatComposerSpeedDisplay(68.4, "en");
    assert.equal(en.text, "Last turn · ≈ 68 tok/s (full-turn avg)");
    assert.match(en.text, /full-turn/i);

    assert.equal(formatComposerSpeedDisplay(0.45, "en").text, "Last turn · ≈ 0.45 tok/s (full-turn avg)");
    assert.equal(formatComposerSpeedDisplay(4.23, "zh").text, "上一轮 · ≈ 4.2 tok/s（整轮均值）");
  });
});

const contextWindow = { usedTokens: 54_200, maxTokens: 200_000, usedPercentage: 27.1 };

function withCache(projection, inputTokens = 150_000, cachedInputTokens = 124_500) {
  Object.assign(projection.providerTurns[0].turnTokenUsage, { inputTokens, cachedInputTokens });
  return projection;
}

describe("composer telemetry", () => {
  test("describes a Codex turn with speed, cache and context and formats both locales", () => {
    const projection = withCache(makeCompletedTurnProjection({
      outputTokens: 1_234, startedAt: utc(0), completedAt: utc(21_900),
    }));
    const metrics = describeComposerTelemetry(projection, contextWindow);
    assert.deepEqual(metrics, {
      speed: { rate: 1_234 / 21.9, outputTokens: 1_234, durationMs: 21_900 },
      cache: { percent: 83, cachedInputTokens: 124_500, inputTokens: 150_000 },
      context: { percent: 27, tone: "normal", usedTokens: 54_200, maxTokens: 200_000 },
    });
    const zh = formatComposerTelemetryDisplay(metrics, "zh-Hans");
    assert.deepEqual(zh.speed, {
      label: "上轮",
      value: "56.3", unit: "tok/s",
      title: "主代理上轮速率：56.3 tok/s（精确输出 1,234 个 token / 整轮时长 21.9s，含推理和工具等待；同一轮可包含多次调用）",
    });
    assert.deepEqual(zh.cache, {
      label: "缓存", value: "83.0%",
      title: "主代理上轮上报的输入中，150,000 个 token 有 124,500 个命中缓存（命中率 83.0%；同一轮可包含多次调用）",
    });
    assert.equal(zh.context.title, "上下文窗口：27%（54.2K / 200K tokens）");
    const en = formatComposerTelemetryDisplay(metrics, "en-US");
    assert.deepEqual(en.speed, {
      label: "Last turn",
      value: "56.3", unit: "tok/s",
      title: "Main-agent last turn rate: 56.3 tok/s (1,234 output tokens / 21.9s full-turn duration, incl. reasoning & tool wait; a turn may include multiple calls)",
    });
    assert.deepEqual(en.cache, {
      label: "Cache", value: "83.0%",
      title: "Of the 150,000 input tokens reported in the main agent's last turn, 124,500 hit cache (83.0% hit rate; a turn may include multiple calls)",
    });
    assert.equal(en.context.title, "Context window: 27% (54.2K / 200K tokens)");
  });

  test("formats partial telemetry without dangling prefixes or labeling context as last turn", () => {
    const sample = {
      speed: { rate: 29.3, outputTokens: 1_172, durationMs: 40_000 },
      cache: { percent: 94.6, cachedInputTokens: 118_250, inputTokens: 125_000 },
      context: { percent: 27, tone: "normal", usedTokens: 54_200, maxTokens: 200_000 },
    };

    const zhFull = formatComposerTelemetryDisplay(sample, "zh-CN");
    assert.equal(zhFull.speed.label, "上轮");
    assert.equal(zhFull.speed.value, "29.3");
    assert.equal(zhFull.cache.label, "缓存");
    assert.equal(zhFull.cache.value, "94.6%");
    assert.equal(
      zhFull.cache.title,
      "主代理上轮上报的输入中，125,000 个 token 有 118,250 个命中缓存（命中率 94.6%；同一轮可包含多次调用）",
    );
    assert.doesNotMatch(zhFull.cache.title, /\d[KM]\b/);

    const enFull = formatComposerTelemetryDisplay(sample, "en-US");
    assert.equal(enFull.speed.label, "Last turn");
    assert.equal(enFull.speed.value, "29.3");
    assert.equal(enFull.cache.label, "Cache");
    assert.equal(enFull.cache.value, "94.6%");
    assert.equal(
      enFull.cache.title,
      "Of the 125,000 input tokens reported in the main agent's last turn, 118,250 hit cache (94.6% hit rate; a turn may include multiple calls)",
    );
    assert.doesNotMatch(enFull.cache.title, /\d[KM]\b/);

    // Missing speed: prefix attaches once to cache instead of dangling or dropping attribution
    assert.equal(formatComposerTelemetryDisplay({ cache: sample.cache, context: sample.context }, "zh").cache.label, "上轮 缓存");
    assert.equal(formatComposerTelemetryDisplay({ cache: sample.cache, context: sample.context }, "en").cache.label, "Last turn Cache");

    // Missing cache: speed keeps prefix once, context stays separate
    const zhSpeedContext = formatComposerTelemetryDisplay({ speed: sample.speed, context: sample.context }, "zh");
    assert.equal(zhSpeedContext.speed.label, "上轮");
    assert.equal(zhSpeedContext.cache, null);
    assert.equal(zhSpeedContext.context.title, "上下文窗口：27%（54.2K / 200K tokens）");

    // Context only: no last-turn label anywhere
    const zhContextOnly = formatComposerTelemetryDisplay({ context: sample.context }, "zh");
    assert.equal(zhContextOnly.speed, null);
    assert.equal(zhContextOnly.cache, null);
    assert.doesNotMatch(zhContextOnly.context.title, /上轮|Last turn/i);
    const enContextOnly = formatComposerTelemetryDisplay({ context: sample.context }, "en");
    assert.doesNotMatch(enContextOnly.context.title, /上轮|Last turn/i);
  });

  test("distinguishes Antigravity reporting zero from absence and clamps inconsistent counts", () => {
    const projection = withCache(makeCompletedTurnProjection({
      providerInstanceId: "antigravity", model: "gemini-3-pro", runStatus: "waiting",
    }), 1000, 0);
    const turn = projection.providerTurns[0];
    turn.tokenUsage = { inputTokens: 1200, cachedInputTokens: 600 };
    assert.equal(formatComposerTelemetryDisplay(describeComposerTelemetry(projection), "en").cache.value, "0.0%");
    for (const invalid of [undefined, null, -1, Infinity, "10"]) {
      turn.turnTokenUsage.cachedInputTokens = invalid;
      assert.deepEqual(describeComposerTelemetry(projection).cache,
        { percent: 50, inputTokens: 1200, cachedInputTokens: 600 });
    }
    delete turn.tokenUsage.cachedInputTokens;
    assert.equal(describeComposerTelemetry(projection).cache, null);
    turn.turnTokenUsage.cachedInputTokens = 1000;
    turn.turnTokenUsage.inputTokens = 0;
    turn.tokenUsage.cachedInputTokens = 600;
    assert.equal(describeComposerTelemetry(projection).cache, null);
    turn.turnTokenUsage.inputTokens = 500;
    assert.equal(describeComposerTelemetry(projection).cache.percent, 100);
  });

  test("cache follows validated previous-turn ownership, while context survives a same-provider model switch", () => {
    const projection = withCache(makeCompletedTurnProjection());
    assert.deepEqual(describeComposerTelemetry(projection, contextWindow, {
      modelSelection: { instanceId: "antigravity", model: "gemini-3-pro" },
    }), { speed: null, cache: null, context: null });
    assert.deepEqual(describeComposerTelemetry(projection, contextWindow, {
      instanceId: "codex", model: "gpt-5.4-mini",
    }), { speed: null, cache: null, context: describeComposerTelemetry(projection, contextWindow).context });
    for (const invalid of [
      { runStatus: "interrupted" }, { runStatus: "failed" }, { localCommand: true },
      { turnModel: "rerouted-model" }, { usageStatus: "partial" }, { usageScope: null }, { outputTokens: 0 },
    ]) {
      const invalidProjection = withCache(makeCompletedTurnProjection(invalid));
      assert.deepEqual(describeComposerTelemetry(invalidProjection), { speed: null, cache: null, context: null });
    }
    projection.thread.activeProviderThreadId = "other";
    assert.equal(describeComposerTelemetry(projection).cache, null);
    assert.equal(describeComposerTelemetry(projection, contextWindow, { instanceId: "antigravity" }).context, null);
    projection.thread.lineage.relationshipToParent = "subagent";
    assert.equal(describeComposerTelemetry(projection, contextWindow).context, null);
  });

  test("validates the context window and applies tones to the displayed percentage", () => {
    const projection = makeProjection();
    for (const [usedPercentage, percent, tone] of [
      [-4, 0, "normal"], [79.4, 79, "normal"], [79.6, 80, "warning"], [80, 80, "warning"],
      [89.4, 89, "warning"], [90, 90, "error"], [103, 100, "error"], [null, 27, "normal"],
    ]) {
      const { context } = describeComposerTelemetry(projection, { ...contextWindow, usedPercentage });
      assert.equal(context.percent, percent);
      assert.equal(context.tone, tone);
    }
    for (const invalid of [
      { maxTokens: undefined }, { maxTokens: 0 }, { maxTokens: Infinity }, { maxTokens: "200000" },
      { usedPercentage: NaN }, { usedPercentage: "27" }, { usedPercentage: null, usedTokens: -1 },
    ]) {
      assert.equal(describeComposerTelemetry(projection, { ...contextWindow, ...invalid }).context, null);
    }
    const withoutCount = describeComposerTelemetry(projection, { maxTokens: 200_000, usedPercentage: 27 });
    assert.equal(formatComposerTelemetryDisplay(withoutCount, "en").context.title, "Context window: 27% (max 200K tokens)");
  });

  test("formats speed below 1, the tenths range, and the thousands boundary", () => {
    for (const [rate, expected] of [[0.04, "0.04"], [0.5, "0.5"], [1, "1.0"], [56.3, "56.3"], [999.9, "999.9"], [1000.4, "1000"]]) {
      const display = formatComposerTelemetryDisplay({ speed: { rate, outputTokens: 10, durationMs: 500 } });
      assert.equal(display.speed.value, expected);
    }
    assert.equal(formatComposerTelemetryDisplay({ speed: null, cache: null, context: null }), null);
  });
});

function bundleSection(source, start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + start.length);
  assert.ok(first !== -1 && last > first, 'Bundle section missing: ' + start);
  return source.slice(first, last);
}

function memoHarness(name, code, localNames, output) {
  // Bind values from the actual compiler-generated memo condition.
  const expressions = Array.from(code.matchAll(/\bt\[\d+\]!==([$a-zA-Z_][\w$]*)/g), (match) => match[1]);
  const names = [...new Set([...expressions, ...localNames])].filter((key) => !key.startsWith("__cs"));
  return 'function ' + name + '(t,deps){const {' + names.join(",") + '}=deps;' + code + 'return ' + output + ';}';
}

function emptyMemo(size) {
  return Object.seal(Array(size).fill(Symbol.for("react.memo_cache_sentinel")));
}

function segmentNames(node) {
  const children = node.props.children;
  return Array.from(children, (child) => {
    if (child.props.children === "·") {
      assert.equal(child.props["aria-hidden"], true);
      return "·";
    }
    return ["speed", "cache", "context"].find((name) => child.props["data-composer-" + name] === "true");
  });
}

function telemetryText(node) {
  return node.props.children
    .map((child) => (child.props.children === "·"
      ? "·"
      : child.props.children
          .map((part) => (typeof part.props.children === "string" ? part.props.children : null))
          .filter(Boolean)
          .join(" ")))
    .join(" ");
}

function loadComposerSpeedVariant(eol, transform = (source) => source) {
  const sourcePath = new URL("../ui/composer-speed.mjs", import.meta.url);
  const lfSource = fs.readFileSync(sourcePath, "utf8").replace(/\r\n?/g, "\n");
  const variantSource = transform(eol === "\r\n" ? lfSource.replace(/\n/g, "\r\n") : lfSource);
  return import(`data:text/javascript;base64,${Buffer.from(variantSource, "utf8").toString("base64")}`);
}

describe("applyComposerSpeedBundlePatch and injected runtime verification", () => {
  test("refuses a bundle whose hash does not match the supported version", () => {
    assert.throws(() => applyComposerSpeedBundlePatch("not the bundle"), /Unexpected SHA-256/);
  });

  test("produces byte-for-byte identical patched output regardless of LF or CRLF module line endings", async () => {
    const rawSource = fs.readFileSync(new URL("../ui/composer-speed.mjs", import.meta.url), "utf8");
    const anchorValues = vm.runInNewContext(
      `${rawSource.slice(rawSource.indexOf("const HEADER_ANCHOR"), rawSource.indexOf("export function readTimestampMs"))}({ HEADER_ANCHOR, VIEW_COMPOSER_START, VIEW_COMPOSER_PROPS, COMPOSER_HEADER, FOOTER_MEMO_READ, FOOTER_MEMO_WRITE, FOOTER_CONTROLS });`,
    );
    const syntheticBundle = [
      anchorValues.HEADER_ANCHOR,
      "/*body*/",
      anchorValues.VIEW_COMPOSER_START,
      "/*props*/",
      anchorValues.VIEW_COMPOSER_PROPS,
      "/*composer*/",
      anchorValues.COMPOSER_HEADER,
      "/*footer-read*/",
      anchorValues.FOOTER_MEMO_READ,
      "/*footer-write*/",
      anchorValues.FOOTER_MEMO_WRITE,
      "/*controls*/",
      anchorValues.FOOTER_CONTROLS,
    ].join("");
    const syntheticHash = createHash("sha256").update(syntheticBundle, "utf8").digest("hex").toUpperCase();
    const rebindHash = (source) => source.replace(EXPECTED_THREAD_ROUTE_VIEW_SHA256, syntheticHash);

    const [lfModule, crlfModule] = await Promise.all([
      loadComposerSpeedVariant("\n", rebindHash),
      loadComposerSpeedVariant("\r\n", rebindHash),
    ]);
    const lfResult = lfModule.applyComposerSpeedBundlePatch(syntheticBundle);
    const crlfResult = crlfModule.applyComposerSpeedBundlePatch(syntheticBundle);

    assert.equal(lfResult.patchedSha256, crlfResult.patchedSha256);
    assert.equal(Buffer.from(lfResult.patchedSource, "utf8").equals(Buffer.from(crlfResult.patchedSource, "utf8")), true);
    assert.equal(lfResult.patchedSource.includes("\r"), false);

    const helperOnly = bundleSection(lfResult.patchedSource, "const __t3ComposerTelemetryRuntime=", "function lK(e)");
    execFileSync(process.execPath, ["--input-type=module", "--check"], { input: helperOnly, stdio: "pipe" });
  });

  test("executes the real ChatView and ChatComposer memo blocks and verifies telemetry rendering", async (t) => {
    if (!Object.hasOwn(process.env, "T3_TEST_VANILLA_ASAR")) {
      t.skip("Optional: set T3_TEST_VANILLA_ASAR to a vanilla T3 server.asar archive to run real bundle/VM verification");
      return;
    }
    const asarPath = process.env.T3_TEST_VANILLA_ASAR;
    assert.ok(asarPath.trim().length > 0, "T3_TEST_VANILLA_ASAR was explicitly set but is empty");
    const { CHAT_ENTRY, entryBytes, readArchive } = await import("../scripts/archive.mjs");
    const original = entryBytes(readArchive(asarPath), CHAT_ENTRY).toString("utf8");
    const { patchedSource, originalSha256, patchedSha256 } = applyComposerSpeedBundlePatch(original);
    assert.equal(originalSha256, EXPECTED_THREAD_ROUTE_VIEW_SHA256);
    assert.match(patchedSha256, /^[0-9A-F]{64}$/);
    assert.notEqual(patchedSha256, originalSha256);
    assert.equal(patchedSource.includes("\r"), false);
    const [lfModule, crlfModule] = await Promise.all([
      loadComposerSpeedVariant("\n"),
      loadComposerSpeedVariant("\r\n"),
    ]);
    const lfResult = lfModule.applyComposerSpeedBundlePatch(original);
    const crlfResult = crlfModule.applyComposerSpeedBundlePatch(original);
    assert.equal(lfResult.patchedSha256, patchedSha256);
    assert.equal(crlfResult.patchedSha256, patchedSha256);
    assert.equal(Buffer.from(lfResult.patchedSource, "utf8").equals(Buffer.from(patchedSource, "utf8")), true);
    assert.equal(Buffer.from(crlfResult.patchedSource, "utf8").equals(Buffer.from(patchedSource, "utf8")), true);
    execFileSync(process.execPath, ["--input-type=module", "--check"], { input: patchedSource, stdio: "pipe" });

    const qvStart = "let Xv;t[725]===";
    const qvEnd = "let $v;t[731]!==";
    assert.equal(bundleSection(patchedSource, qvStart, qvEnd), bundleSection(original, qvStart, qvEnd));
    assert.match(patchedSource, /function lK\(e\)\{let t=\(0,Q\.c\)\(841\)/);
    assert.match(patchedSource, /TB=\(0,Z\.memo\)\(function\(e\)\{let t=\(0,Q\.c\)\(1234\)/);
    const helperCode = bundleSection(patchedSource, "const __t3ComposerTelemetryRuntime=", "function lK(e)");
    const viewCode = bundleSection(patchedSource, "let __csLoc=", "let Hv;t[670]");
    const footerCode = bundleSection(patchedSource, "let fp;t[1181]", "let pp;return t[1224]");
    const jsx = (type, props, key) => ({ type, props, key });
    let locale = "en";
    const runtime = vm.runInNewContext([
      helperCode,
      memoHarness("runView", viewCode, ["q", "vl", "h", "fs", "Pt", "ps", "Ys", "Qs", "Zs", "Ks", "Te"], "Vv"),
      memoHarness("runFooter", footerCode, [], "fp"),
      "({ runView, runFooter, render: __t3ComposerTelemetryRuntime.renderComposerTelemetry });",
    ].join("\n"), {
      es: () => locale, $: { jsx, jsxs: jsx }, TB: "ChatComposer", YF: "PrimaryActions", aC: "VoiceSetup",
      rK: [], aK: [], Sr: (...classes) => classes.filter(Boolean).join(" "), ty: () => "", Pf: () => false,
    });

    const codex = withCache(makeCompletedTurnProjection({ outputTokens: 1_234, startedAt: utc(0), completedAt: utc(21_900) }));
    const agy = withCache(makeCompletedTurnProjection({ providerInstanceId: "antigravity",
      model: "antigravity-default", turnModel: "gemini-3-pro", runStatus: "waiting", outputTokens: 500 }), 500, 0);
    const rerouted = withCache(makeCompletedTurnProjection({ model: "model-alpha", turnModel: "model-beta" }));
    const ds = [
      { instanceId: "codex", driver: "codex", models: [{ slug: "gpt-5.4" }] },
      { instanceId: "antigravity", driver: "antigravity", models: [{ slug: "gemini-3-pro", aliases: ["antigravity-default"] }] },
    ];
    const viewMemo = emptyMemo(841);
    const view = {
      q: codex, vl: contextWindow, Cd: true, y: true, je: {}, yg: {}, kr: {}, Zh: [],
      Ys: "codex", Qs: "gpt-5.4", Zs: ds[0], Ks: "codex", Zr: codex.thread, ds,
    };
    const telemetry = (composer) => composer.props.__t3ComposerTelemetry;
    const codexComposer = runtime.runView(viewMemo, view);
    const en = telemetry(codexComposer);
    assert.equal(codexComposer.type, "ChatComposer");
    assert.strictEqual(runtime.runView(viewMemo, view), codexComposer);
    assert.strictEqual(runtime.runView(viewMemo, { ...view, vl: { ...contextWindow } }), codexComposer);
    assert.equal(en.props["data-composer-telemetry"], "true");
    for (const attribute of ["role", "aria-live", "tabIndex", "data-resting-block"]) assert.equal(en.props[attribute], undefined);
    assert.equal(en.props.style.whiteSpace, "nowrap");
    assert.deepEqual(segmentNames(en), ["speed", "·", "cache", "·", "context"]);
    assert.equal(telemetryText(en), "Last turn 56.3 tok/s · Cache 83.0% · 27%");
    assert.equal(en.props.children[0].props.children[0].props.children, "Last turn");
    assert.equal(en.props.children[0].props.children[1].props.children, "56.3");
    assert.equal(en.props.children[0].props.children[2].props.children, "tok/s");
    assert.equal(en.props.children[2].props.children[0].props.children, "Cache");
    assert.equal(en.props.children[2].props.children[1].props.children, "83.0%");
    assert.match(en.props.children[0].props.title, /Main-agent last turn.*1,234 output tokens.*21\.9s full-turn duration.*reasoning & tool wait/);
    assert.match(en.props.children[2].props.title, /150,000 input tokens reported in the main agent's last turn, 124,500 hit cache/);

    const byContext = (node) => node.props.children.at(-1).props.children[0];
    const ring = byContext(en);
    assert.equal(ring.type, "svg");
    assert.equal(ring.props.width, 14);
    assert.equal(ring.props.height, 14);
    assert.equal(ring.props["aria-hidden"], true);
    const [track, progress] = ring.props.children;
    const circumference = 2 * Math.PI * 5.75;
    assert.equal(track.props.strokeOpacity, 0.28);
    assert.equal(progress.props.stroke, "var(--info, #3b82f6)");
    assert.equal(progress.props.strokeDasharray, circumference);
    assert.equal(progress.props.strokeDashoffset, circumference * 0.73);
    for (const [usedPercentage, stroke] of [[80, "var(--warning, #f59e0b)"], [90, "var(--destructive, #ef4444)"]]) {
      const updated = runtime.runView(viewMemo, { ...view, vl: { ...contextWindow, usedPercentage } });
      assert.notStrictEqual(updated, codexComposer);
      assert.equal(byContext(telemetry(updated)).props.children[1].props.stroke, stroke);
    }

    const switched = runtime.runView(viewMemo, { ...view, fs: true, Pt: { instanceId: "antigravity", model: "antigravity-default" } });
    assert.equal(telemetry(switched), null);
    const sameProvider = runtime.runView(viewMemo, { ...view, fs: true, Pt: { instanceId: "codex", model: "gpt-5.4-mini" } });
    assert.deepEqual(segmentNames(telemetry(sameProvider)), ["context"]);
    assert.equal(telemetryText(telemetry(sameProvider)), "27%");
    assert.doesNotMatch(telemetry(sameProvider).props.children[0].props.title, /上轮|Last turn/i);
    const agyView = { ...view, q: agy, vl: null, Ys: "antigravity", Qs: "antigravity-default", Zs: ds[1], Ks: "antigravity", Zr: agy.thread };
    const agyComposer = runtime.runView(viewMemo, agyView);
    assert.deepEqual(segmentNames(telemetry(agyComposer)), ["speed", "·", "cache"]);
    assert.equal(telemetryText(telemetry(agyComposer)), "Last turn 100.0 tok/s · Cache 0.0%");
    assert.equal(telemetry(agyComposer).props.children[0].props.children[1].props.children, "100.0");
    assert.equal(telemetry(agyComposer).props.children[2].props.children[1].props.children, "0.0%");
    locale = "zh";
    const translated = runtime.runView(viewMemo, agyView);
    assert.notStrictEqual(translated, agyComposer);
    assert.equal(telemetryText(telemetry(translated)), "上轮 100.0 tok/s · 缓存 0.0%");
    assert.equal(telemetry(translated).props.children[0].props.children[0].props.children, "上轮");
    assert.equal(telemetry(translated).props.children[2].props.children[0].props.children, "缓存");
    assert.match(telemetry(translated).props.children[0].props.title, /主代理上轮.*精确输出 500 个 token.*整轮时长 5\.0s.*推理和工具等待/);
    assert.match(telemetry(translated).props.children[2].props.title, /主代理上轮上报的输入中，500 个 token 有 0 个命中缓存/);

    // Verify exact target zh/en bottom-bar strings and missing-item rendering via injected renderer
    const preciseProj = withCache(
      makeCompletedTurnProjection({ outputTokens: 1_172, startedAt: utc(0), completedAt: utc(40_000) }),
      125_000,
      118_250,
    );
    const zhPrecise = runtime.render({ jsx, jsxs: jsx }, preciseProj, null, false, false, "zh-CN");
    assert.equal(telemetryText(zhPrecise), "上轮 29.3 tok/s · 缓存 94.6%");
    assert.equal(
      zhPrecise.props.children[2].props.title,
      "主代理上轮上报的输入中，125,000 个 token 有 118,250 个命中缓存（命中率 94.6%；同一轮可包含多次调用）",
    );
    const enPrecise = runtime.render({ jsx, jsxs: jsx }, preciseProj, null, false, false, "en-US");
    assert.equal(telemetryText(enPrecise), "Last turn 29.3 tok/s · Cache 94.6%");
    assert.equal(
      enPrecise.props.children[2].props.title,
      "Of the 125,000 input tokens reported in the main agent's last turn, 118,250 hit cache (94.6% hit rate; a turn may include multiple calls)",
    );
    // When only context survives a same-provider model switch in zh, no "上轮" label leaks onto context
    const zhContextOnlyRendered = runtime.render(
      { jsx, jsxs: jsx },
      preciseProj,
      contextWindow,
      false,
      false,
      "zh-CN",
      { instanceId: "codex", model: "gpt-5.4-mini" },
    );
    assert.deepEqual(segmentNames(zhContextOnlyRendered), ["context"]);
    assert.equal(telemetryText(zhContextOnlyRendered), "27%");
    assert.doesNotMatch(zhContextOnlyRendered.props.children[0].props.title, /上轮|Last turn/i);
    // When speed is absent (e.g. zero duration) and fallback cache is absent/present, verify no dangling prefix
    const zeroDur = withCache(makeCompletedTurnProjection({ outputTokens: 1_172, startedAt: utc(1000), completedAt: utc(1000) }), 125_000, 118_250);
    assert.equal(runtime.render({ jsx, jsxs: jsx }, zeroDur, null, false, false, "zh-CN"), null);
    assert.equal(telemetryText(runtime.render({ jsx, jsxs: jsx }, zeroDur, contextWindow, false, false, "zh-CN")), "27%");
    // Reset locale back to "en" for remaining assertions if needed
    locale = "zh";
    assert.equal(telemetry(runtime.runView(viewMemo, { ...agyView, Su: true })), null);
    assert.equal(telemetry(runtime.runView(viewMemo, { ...agyView, h: true })), null);
    assert.equal(telemetry(runtime.runView(viewMemo, { ...view, q: rerouted, vl: null, Qs: "model-alpha", Zr: rerouted.thread })), null);

    const team = makeCompletedTurnProjection({ model: "team-a/gpt-5.4", turnModel: "team-a/gpt-5.4" });
    const teamView = { ...view, q: team, vl: null, Qs: "team-a/gpt-5.4", Zr: team.thread };
    const teamTelemetry = telemetry(runtime.runView(viewMemo, teamView));
    assert.deepEqual(segmentNames(teamTelemetry), ["speed"]);
    assert.equal(telemetryText(teamTelemetry), "上轮 68.0 tok/s");
    const teamSwitch = { ...teamView, fs: true, Pt: { instanceId: "codex", model: "team-b/gpt-5.4" } };
    assert.equal(telemetry(runtime.runView(viewMemo, teamSwitch)), null);
    const invalidUsage = makeCompletedTurnProjection({ usageStatus: "partial" });
    assert.equal(telemetry(runtime.runView(viewMemo, { ...view, q: invalidUsage, vl: null })), null);

    const footerMemo = emptyMemo(1234);
    const footer = {
      e: codexComposer.props, Yt: [], Se: {}, Hc: false, tu: false, Ca: false, pu: 0, au: false,
      Ia: false, zc: { state: { phase: "idle" }, setup: {} }, xu: jsx("ModelPicker", {}),
    };
    const controls = (node) => node.props.children[1].props.children[0];
    const initial = runtime.runFooter(footerMemo, footer);
    assert.equal(controls(initial).props["data-chat-composer-footer-controls"], "true");
    assert.strictEqual(controls(initial).props.children[0], en);
    assert.strictEqual(controls(initial).props.children[1], footer.xu);
    assert.strictEqual(runtime.runFooter(footerMemo, footer), initial);
    for (const [guard, value] of [["Hc", true], ["tu", true], ["Ca", true], ["pu", 1], ["au", true]]) {
      const hiddenState = { ...footer, [guard]: value };
      const hidden = runtime.runFooter(footerMemo, hiddenState);
      assert.equal(controls(hidden).props.children[0], null, guard);
      assert.strictEqual(controls(hidden).props.children[1], footer.xu);
      assert.strictEqual(runtime.runFooter(footerMemo, hiddenState), hidden);
      assert.strictEqual(controls(runtime.runFooter(footerMemo, footer)).props.children[0], en);
    }
    const updated = runtime.runFooter(footerMemo, { ...footer, e: translated.props });
    assert.strictEqual(controls(updated).props.children[0], telemetry(translated));
    assert.equal(controls(runtime.runFooter(footerMemo, { ...footer, e: {} })).props.children[0], null);
  });
});

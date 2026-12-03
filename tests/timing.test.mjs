import assert from "node:assert/strict";
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createComposerTiming } from "../server/timing.mjs";

const DatabaseSync = (await import("node:sqlite").catch(() => ({}))).DatabaseSync;
const makeTiming = (home, env = {}) =>
  createComposerTiming({ fs, path, homedir: () => home, DatabaseSync, env });

test("generation rates use the median of request windows; TTFT includes bursts independently", () => {
  const result = makeTiming("").summarize([
    { out: 300, ms: 6000, ttft_ms: 3000, flow_ms: 2400 },
    { out: 800, ms: 5000, ttft_ms: 1000, flow_ms: 3500 },
    { out: 300, ms: 4200, ttft_ms: 4000, flow_ms: 80 },
    { out: 2200, reasoning: 2000, ms: 13000, ttft_ms: 10000, first_text_ms: 11000, flow_ms: 1800 },
  ], "magpie");
  assert.deepEqual(result, {
    source: "magpie",
    speed: { rate: 100, sampleCount: 3, lowerBound: false },
    ttft: { ms: 4500, sampleCount: 4, scope: "request" },
  });
});

const SESSION = "abcd0000-0000-0000-0000-000000000001";
const OTHER = "abcd0000-0000-0000-0000-000000000002";
const TURN = "abcd0000-0000-0000-0000-000000000003";
const startedAt = "2026-12-03T08:00:00.000Z";
const completedAt = "2026-12-03T08:00:18.000Z";

function setup(t, driver, { model = "test-model", usage = { usageScope: "main_agent", outputTokens: 1500 } } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "composer-timing-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const config = { stateDir: path.join(home, ".t3", "userdata") };
  fs.mkdirSync(config.stateDir, { recursive: true });
  config.dbPath = path.join(config.stateDir, "statev2.sqlite");
  const db = new DatabaseSync(config.dbPath);
  db.exec(`CREATE TABLE orchestration_v2_projection_provider_turns (
    provider_turn_id TEXT, thread_id TEXT, provider_thread_id TEXT, node_id TEXT, status TEXT,
    started_at TEXT, completed_at TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_provider_threads (
    provider_thread_id TEXT, thread_id TEXT, owner_node_id TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_nodes (
      node_id TEXT, thread_id TEXT, kind TEXT, parent_node_id TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT, deleted_at TEXT, payload_json TEXT);`);
  db.prepare("INSERT INTO orchestration_v2_projection_nodes VALUES (?, ?, ?, ?, ?)")
    .run("root", "thread", "root_turn", null, '{"countsForRun":true}');
  db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?)")
    .run("thread", null, '{}');
  const ref = (nativeId) => ({ strength: "strong", nativeId });
  db.prepare("INSERT INTO orchestration_v2_projection_provider_threads VALUES (?, ?, ?, ?)")
    .run("provider-thread", "thread", null, JSON.stringify({ driver, nativeThreadRef: ref(SESSION) }));
  db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run("provider-turn", "thread", "provider-thread", "root", "completed", startedAt, completedAt, JSON.stringify({
      providerThreadId: "provider-thread", startedAt, completedAt, nativeTurnRef: ref(TURN), model,
      turnTokenUsage: usage,
    }));
  db.close();
  return { home, config };
}

function codexRollout(home, includeResponse = true) {
  const directory = path.join(home, ".codex", "sessions");
  fs.mkdirSync(directory, { recursive: true });
  const log = path.join(directory, "rollout.jsonl");
  const db = new DatabaseSync(path.join(home, ".codex", "state_5.sqlite"));
  db.exec("CREATE TABLE threads (id TEXT, rollout_path TEXT)");
  db.prepare("INSERT INTO threads VALUES (?, ?)").run(SESSION, log);
  db.close();
  const record = (type, payload) => JSON.stringify({ type, payload });
  fs.writeFileSync(log, [
    record("session_meta", { id: SESSION }),
    ...(includeResponse ? [record("token_usage_record", { turn_id: TURN, session_id: SESSION, response_id: "response-this-turn" })] : []),
    record("event_msg", { type: "task_complete", turn_id: TURN, duration_ms: 15000, time_to_first_token_ms: 2500 }),
    record("event_msg", { type: "task_complete", turn_id: OTHER, duration_ms: 10000, time_to_first_token_ms: 1000 }),
  ].join("\n"));
}

function magpieLog(home, rows) {
  const directory = path.join(home, ".config", "magpie");
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, "usage.jsonl"), rows.map((row) => JSON.stringify(row)).join("\n"));
}

test("Codex reads its native TTFT without token usage or Magpie", { skip: !DatabaseSync }, async (t) => {
  const { home, config } = setup(t, "codex", { usage: null });
  codexRollout(home);
  const expected = {
    providerTurnId: "provider-turn", source: "codex", speed: null,
    ttft: { ms: 2500, sampleCount: 1, scope: "turn" },
  };
  const timing = makeTiming(home);
  assert.deepEqual(await timing.readMetrics(config, "thread", "provider-turn"), expected);
  assert.deepEqual(await timing.readMetrics(config, "different-thread", "provider-turn"), {
    providerTurnId: "provider-turn", source: null, speed: null, ttft: null,
  });
});

const gateway = {
  status: 200, route_id: 1, native_session: SESSION, model: "vendor-a/test-model",
  response_id: "response-this-turn", t: startedAt, ms: 7000, ttft_ms: 2000, flow_ms: 4800, out: 500,
};

test("Magpie uses the local ledger, exact response IDs and compatible model namespaces", { skip: !DatabaseSync }, async (t) => {
  const { home, config } = setup(t, "codex", { model: "vendor-a/test-model" });
  codexRollout(home);
  magpieLog(home, [
    gateway, { ...gateway },
    { ...gateway, route_id: 2, native_session: OTHER },
    { ...gateway, route_id: 3, response_id: "another-turn" },
    { ...gateway, route_id: 4, model: "vendor-b/test-model", ttft_ms: 3000 },
    { ...gateway, route_id: 6, model: "vendor-b/test-model", served: "test-model", ttft_ms: 3200 },
    { ...gateway, route_id: 5, source: "reported", ttft_ms: 3500 },
  ]);
  const timing = makeTiming(home);
  assert.deepEqual(await timing.readMetrics(config, "thread", "provider-turn"), {
    providerTurnId: "provider-turn", source: "magpie",
    speed: { rate: 100, sampleCount: 1, lowerBound: false },
    ttft: { ms: 2000, sampleCount: 1, scope: "request" },
  });
  const disabled = makeTiming(home, { COMPOSER_METRICS_MAGPIE: "off" });
  assert.equal((await disabled.readMetrics(config, "thread", "provider-turn")).source, "codex");
});

test("matching session, model, and wall-clock window alone cannot supply Magpie readings", { skip: !DatabaseSync }, async (t) => {
  const { home, config } = setup(t, "codex", { model: "vendor-a/test-model" });
  codexRollout(home, false);
  magpieLog(home, [gateway]);
  assert.deepEqual(await makeTiming(home).readMetrics(config, "thread", "provider-turn"), {
    providerTurnId: "provider-turn", source: "codex", speed: null,
    ttft: { ms: 2500, sampleCount: 1, scope: "turn" },
  });
});

test("Magpie's speed floor keeps independently timed Codex first-token data", { skip: !DatabaseSync }, async (t) => {
  const { home, config } = setup(t, "codex", { model: "vendor-a/test-model" });
  codexRollout(home);
  magpieLog(home, [{ ...gateway, out: 1200, ms: 12000, flow_ms: 0, ttft_ms: 0 }]);
  assert.deepEqual(await makeTiming(home).readMetrics(config, "thread", "provider-turn"), {
    providerTurnId: "provider-turn", source: "magpie",
    speed: { rate: 100, sampleCount: 1, lowerBound: true },
    ttft: { ms: 2500, sampleCount: 1, scope: "turn", source: "codex" },
  });
});

test("absent flow yields a whole-request floor only for sufficiently large calls", () => {
  const reader = makeTiming("");
  assert.deepEqual(reader.summarize([{ out: 500, ms: 12000, ttft_ms: 2000 }], "antigravity"), {
    source: "antigravity", speed: null, ttft: { ms: 2000, sampleCount: 1, scope: "request" },
  });
  const result = reader.summarize([{ out: 1200, ms: 12000, ttft_ms: 2000 }], "antigravity");
  assert.deepEqual(result.speed, { rate: 100, sampleCount: 1, lowerBound: true });
});

function varint(value) {
  const bytes = [];
  while (value > 127) {
    bytes.push((value % 128) | 128);
    value = Math.floor(value / 128);
  }
  return Buffer.from([...bytes, value]);
}

function field(tag, value) {
  if (typeof value === "number") return Buffer.concat([varint(tag * 8), varint(value)]);
  return Buffer.concat([varint(tag * 8 + 2), varint(value.length), value]);
}

function antigravitySteps(config, output = 1200) {
  const directory = path.join(config.stateDir, "providers", "antigravity", "profile", "antigravity-acp", "conversations");
  fs.mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(path.join(directory, SESSION + ".db"));
  db.exec("CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, metadata BLOB)");
  const base = Date.parse(startedAt) / 1000;
  const step = (id, start, first, end, out) => Buffer.concat([
    field(1, field(1, base + start)), field(6, field(1, base + first)),
    field(7, field(1, base + end)),
    ...(out === null ? [] : [field(9, Buffer.concat([field(3, out), field(11, Buffer.from(id))]))]),
  ]);
  const insert = db.prepare("INSERT INTO steps VALUES (?, ?, ?)");
  insert.run(1, 15, step("previous", -8, -5, -1, 500));
  if (output === null) {
    insert.run(2, 15, step("this-request", 1, 3, 9, null));
  } else {
    insert.run(2, 15, step("this-request", 1, 3, 6, 300));
    insert.run(3, 15, step("this-request", 6, 7, 9, output));
  }
  // An ACP helper step can also have a first timestamp.
  insert.run(4, 132, step("helper", 4, 8, 10, null));
  db.close();
}

test("direct Antigravity decodes bounded local step metadata without Magpie", { skip: !DatabaseSync }, async (t) => {
  const { home, config } = setup(t, "antigravity");
  antigravitySteps(config);
  const timing = makeTiming(home);
  assert.deepEqual(await timing.readMetrics(config, "thread", "provider-turn"), {
    providerTurnId: "provider-turn", source: "antigravity",
    speed: { rate: 150, sampleCount: 1, lowerBound: true },
    ttft: { ms: 2000, sampleCount: 1, scope: "request" },
  });
});

test("Antigravity keeps TTFT with partial totals or absent step tokens", { skip: !DatabaseSync }, async (t) => {
  const usage = { usageScope: "main_agent", usageStatus: "partial", outputTokens: 0 };
  for (const out of [1200, null]) {
    const { home, config } = setup(t, "antigravity", { usage });
    antigravitySteps(config, out);
    assert.deepEqual(await makeTiming(home).readMetrics(config, "thread", "provider-turn"), {
      providerTurnId: "provider-turn", source: "antigravity", speed: null,
      ttft: { ms: 2000, sampleCount: 1, scope: "request" },
    });
  }
});

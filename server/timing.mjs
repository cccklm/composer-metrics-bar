// The installer embeds this factory in the version-checked T3 server bundle.
export function createComposerTiming({ fs, path, homedir, DatabaseSync, env }) {
  const MAX_LOG_BYTES = 32 * 1024 * 1024;
  const MAX_MAGPIE_LOG_BYTES = 8 * 1024 * 1024;
  const MAX_METADATA_BYTES = 1024 * 1024;
  // PLANNER_RESPONSE in the Antigravity v0.1.13 trajectory reader.
  const ANTIGRAVITY_MODEL_STEP = 15;
  const NATIVE_ID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const validNumber = (value) => typeof value === "number" && Number.isFinite(value) && value > 0;
  const cleanModel = (value) => typeof value === "string"
    ? value.trim().toLowerCase().replace(/[-_:](low|medium|high|xhigh)$/, "")
    : "";

  function matchingModel(expected, observed) {
    if (!expected || !observed) return false;
    const expectedParts = expected.split("/");
    const observedParts = observed.split("/");
    return expected === observed ||
      (expectedParts.length === 1 || observedParts.length === 1) &&
      expectedParts.at(-1) === observedParts.at(-1);
  }

  function decodeSpeed(row) {
    const { out, ms, ttft_ms: first, first_text_ms: text, first_reasoning_ms: thought, flow_ms: flow } = row;
    const reasoning = row.reasoning ?? 0;
    if (!validNumber(flow) || !validNumber(first) || !validNumber(ms) || !validNumber(out) ||
        !Number.isSafeInteger(reasoning) || reasoning < 0 || reasoning > out ||
        (row.reasoning_hidden && !validNumber(text) && !validNumber(thought))) return null;
    const hasText = validNumber(text);
    const hasThought = validNumber(thought);
    if ((hasText && (text < first || text > ms)) || (hasThought && thought > ms)) return null;
    const answer = out - reasoning;
    const from = reasoning > 0 && hasText ? text : first;
    // Magpie uses the output window as the divisor. Flow detects buffered bursts.
    const start = reasoning > 0 && !hasThought ? (hasText ? text : null)
      : hasThought ? Math.min(first, thought) : first;
    if (start === null) return null;
    const tokens = reasoning > 0 && !hasThought ? answer : out;
    const window = ms - start;
    const tail = ms - from;
    if (!tokens || window < 100 || tokens * 1000 > 10000 * window ||
        flow * 4 < tail ||
        (window < 1000 && start > 4 * window) ||
        (reasoning > 0 && hasText && answer * (text - first) > 20 * reasoning * tail)) return null;
    return tokens * 1000 / window;
  }

  function summarize(rows, source) {
    const measured = rows.map(decodeSpeed).filter((rate) => rate !== null);
    // A whole-request rate includes waiting, so it is a conservative floor
    // when the source cannot show the output actually arrived progressively.
    const floors = rows.filter((row) => !validNumber(row.flow_ms) &&
      Number.isSafeInteger(row.out) && row.out >= 1000 && validNumber(row.ms) && row.ms >= 1000)
      .map((row) => row.out * 1000 / row.ms)
      .filter((rate) => Number.isFinite(rate) && rate <= 10000);
    const rates = (measured.length ? measured : floors).sort((a, b) => a - b);
    const times = rows.filter((row) => validNumber(row.ttft_ms) && row.ttft_ms <= row.ms)
      .map((row) => row.ttft_ms);
    const middle = Math.floor(rates.length / 2);
    const median = rates.length % 2 ? rates[middle] : (rates[middle - 1] + rates[middle]) / 2;
    return {
      source: rates.length || times.length ? source : null,
      speed: rates.length ? { rate: median, sampleCount: rates.length, lowerBound: !measured.length } : null,
      ttft: times.length
        ? { ms: times.reduce((sum, ms) => sum + ms, 0) / times.length, sampleCount: times.length, scope: "request" }
        : null,
    };
  }

  function query(file, callback) {
    const db = new DatabaseSync(file, { readOnly: true, enableDoubleQuotedStringLiterals: false });
    try {
      db.exec("PRAGMA query_only = ON; PRAGMA busy_timeout = 100");
      return callback(db);
    } finally {
      db.close();
    }
  }

  function loadTurn(database, threadId, providerTurnId) {
    return query(database, (db) => {
      const row = db.prepare(`SELECT t.payload_json AS turn, p.payload_json AS providerThread
        FROM orchestration_v2_projection_provider_turns AS t
        JOIN orchestration_v2_projection_provider_threads AS p
          ON p.provider_thread_id = t.provider_thread_id AND p.thread_id = t.thread_id
        JOIN orchestration_v2_projection_nodes AS n ON n.node_id = t.node_id AND n.thread_id = t.thread_id
        JOIN orchestration_v2_projection_threads AS a ON a.thread_id = t.thread_id
        WHERE t.thread_id = ? AND t.provider_turn_id = ? AND p.owner_node_id IS NULL
          AND t.status = 'completed' AND n.kind = 'root_turn' AND n.parent_node_id IS NULL
          AND json_extract(n.payload_json, '$.countsForRun') = 1 AND a.deleted_at IS NULL
          AND coalesce(json_extract(a.payload_json, '$.lineage.relationshipToParent'), '') <> 'subagent'`).get(threadId, providerTurnId);
      if (!row) return null;
      const turn = JSON.parse(row.turn);
      const provider = JSON.parse(row.providerThread);
      const sessionRef = turn.nativeThreadRef ?? provider.nativeThreadRef;
      const start = Date.parse(turn.startedAt);
      const end = Date.parse(turn.completedAt);
      const usage = turn.turnTokenUsage;
      if (turn.promptDropped || (usage?.usageScope != null && usage.usageScope !== "main_agent") ||
          sessionRef?.strength !== "strong" || !NATIVE_ID.test(sessionRef.nativeId ?? "") ||
          !Number.isFinite(start) || !Number.isFinite(end) || start >= end ||
          !["codex", "antigravity"].includes(provider.driver)) return null;
      const neighbors = db.prepare(`SELECT payload_json AS turn
        FROM orchestration_v2_projection_provider_turns
        WHERE provider_thread_id = ? AND provider_turn_id <> ? AND started_at IS NOT NULL
          AND started_at < ? AND (completed_at IS NULL OR completed_at > ?) LIMIT 1`)
        .get(turn.providerThreadId, providerTurnId, turn.completedAt, turn.startedAt);
      return {
        driver: provider.driver, sessionId: sessionRef.nativeId, start, end, overlapping: !!neighbors,
        nativeTurnId: turn.nativeTurnRef?.strength === "strong" ? turn.nativeTurnRef.nativeId : null,
        model: cleanModel(turn.model ?? usage?.models?.[0]), outputTokens: usage?.outputTokens,
      };
    });
  }

  function storedFile(root, candidate) {
    try {
      const realRoot = fs.realpathSync.native(root);
      const realFile = fs.realpathSync.native(candidate);
      const relative = path.relative(realRoot, realFile);
      return relative && relative !== ".." && !relative.startsWith(".." + path.sep) &&
        !path.isAbsolute(relative) && fs.statSync(realFile).isFile() ? realFile : null;
    } catch {
      return null;
    }
  }

  async function readSmallLog(file, tail = false) {
    const handle = await fs.promises.open(file, "r");
    try {
      const totalSize = (await handle.stat()).size;
      if (!tail && totalSize > MAX_LOG_BYTES) return null;
      const start = tail ? Math.max(0, totalSize - MAX_MAGPIE_LOG_BYTES) : 0;
      const length = totalSize - start;
      const buffer = Buffer.alloc(length);
      let position = 0;
      while (position < length) {
        const { bytesRead } = await handle.read(buffer, position, length - position, start + position);
        if (!bytesRead) break;
        position += bytesRead;
      }
      const contents = buffer.subarray(0, position).toString("utf8");
      const firstNewline = contents.indexOf("\n");
      return start === 0 ? contents : firstNewline === -1 ? "" : contents.slice(firstNewline + 1);
    } finally {
      await handle.close();
    }
  }

  async function readCodexTurn(turn) {
    if (!turn.nativeTurnId) return null;
    const override = env.CODEX_HOME?.trim();
    const roots = new Set([...(override ? [path.resolve(override.replace(/^~(?=[\\/]|$)/, homedir()))] : []),
      path.join(homedir(), ".codex")]);
    for (const root of roots) {
      let indexes;
      try {
        indexes = fs.readdirSync(root).filter((name) => /^state_\d+\.sqlite$/.test(name))
          .sort((a, b) => b.localeCompare(a, "en", { numeric: true })).slice(0, 3);
      } catch {
        continue;
      }
      for (const name of indexes) {
        try {
          const index = storedFile(root, path.join(root, name));
          if (!index) continue;
          const entry = query(index, (db) => db.prepare("SELECT rollout_path FROM threads WHERE id = ?")
            .get(turn.sessionId));
          if (!entry?.rollout_path) continue;
          const file = ["sessions", "archived_sessions"].map((dir) =>
            storedFile(path.join(root, dir), entry.rollout_path)).find(Boolean);
          if (!file || !file.endsWith(".jsonl")) continue;
          const contents = await readSmallLog(file);
          if (!contents) continue;
          let verifiedSession = false;
          let completion;
          const responses = new Set();
          for (const line of contents.split("\n")) {
            if (!/"(?:session_meta|task_complete|token_usage_record)"/.test(line)) continue;
            let record;
            try { record = JSON.parse(line); } catch { continue; }
            const data = record.payload;
            if (!data) continue;
            if (record.type === "session_meta") verifiedSession = data.id === turn.sessionId;
            if (data.turn_id !== turn.nativeTurnId) continue;
            if (record.type === "token_usage_record" &&
                (data.session_id ?? data.thread_id) === turn.sessionId && typeof data.response_id === "string") {
              responses.add(data.response_id);
            }
            if (record.type === "event_msg" && data.type === "task_complete") completion = data;
          }
          if (!verifiedSession) continue;
          const ttft = completion?.time_to_first_token_ms;
          return {
            responses,
            ttft: completion && !completion.error && validNumber(ttft) &&
              validNumber(completion.duration_ms) && ttft <= completion.duration_ms
              ? { ms: ttft, sampleCount: 1, scope: "turn" } : null,
          };
        } catch {
          // A missing or changing index is an unavailable source.
        }
      }
    }
    return null;
  }

  function fields(bytes) {
    if (!(bytes instanceof Uint8Array)) return new Map();
    const values = new Map();
    let offset = 0;
    function varint() {
      let value = 0;
      for (let shift = 0; shift < 70 && offset < bytes.length; shift += 7) {
        const byte = bytes[offset++];
        value += (byte & 127) * 2 ** shift;
        if (byte < 128) return value;
      }
      throw new Error("Invalid metadata varint");
    }
    while (offset < bytes.length) {
      const tag = varint();
      const number = Math.floor(tag / 8);
      const type = tag % 8;
      if (!number || !Number.isSafeInteger(tag)) throw new Error("Invalid metadata field");
      if (type === 0) values.set(number, varint());
      else if (type === 2) {
        const length = varint();
        if (length > bytes.length - offset) throw new Error("Truncated metadata");
        values.set(number, bytes.subarray(offset, offset + length));
        offset += length;
      } else if (type === 1 || type === 5) {
        offset += type === 1 ? 8 : 4;
        if (offset > bytes.length) throw new Error("Truncated metadata");
      } else throw new Error("Unsupported metadata field");
    }
    return values;
  }

  function timestamp(value) {
    const time = fields(value);
    const seconds = time.get(1);
    const nanos = time.get(2) ?? 0;
    return validNumber(seconds) && Number.isSafeInteger(seconds) && Number.isInteger(nanos) &&
      nanos >= 0 && nanos < 1e9 ? seconds * 1000 + nanos / 1e6 : null;
  }

  function antigravityStep(metadata) {
    const step = fields(metadata);
    const usage = fields(step.get(9));
    const out = usage.get(3);
    const started = timestamp(step.get(1));
    const first = timestamp(step.get(6));
    const ended = timestamp(step.get(7));
    if (!started || !ended || ended <= started) return null;
    const id = usage.get(11);
    const nestedModel = fields(step.get(24));
    const model = nestedModel.get(12) ?? nestedModel.get(8);
    return {
      started, first, ended, out: Number.isSafeInteger(out) && out > 0 ? out : null,
      id: id instanceof Uint8Array ? Buffer.from(id).toString("utf8") : null,
      model: model instanceof Uint8Array ? cleanModel(Buffer.from(model).toString("utf8")) : "",
    };
  }

  function readAntigravityTurn(stateDir, turn) {
    if (turn.overlapping) return [];
    const root = path.join(stateDir, "providers", "antigravity");
    const files = fs.readdirSync(root, { withFileTypes: true }).filter((file) => file.isDirectory())
      .map((profile) => storedFile(root, path.join(root, profile.name, "antigravity-acp",
        "conversations", turn.sessionId + ".db"))).filter(Boolean);
    if (files.length !== 1) return [];
    return query(files[0], (db) => {
      const steps = db.prepare("SELECT idx, metadata FROM steps WHERE step_type = ? " +
        "AND length(metadata) BETWEEN 1 AND ? ORDER BY idx DESC LIMIT 512")
        .all(ANTIGRAVITY_MODEL_STEP, MAX_METADATA_BYTES);
      const unique = new Map();
      for (const row of steps.reverse()) {
        let step;
        try { step = antigravityStep(row.metadata); } catch { continue; }
        if (!step) continue;
        const key = step.id ?? row.idx;
        const previous = unique.get(key);
        if (previous) {
          step.started = previous.started;
          step.first = previous.first ?? step.first;
        }
        unique.set(key, step);
      }
      return [...unique.values()]
        .filter((step) => step.started >= turn.start && step.ended <= turn.end &&
          (!step.model || !turn.model || matchingModel(turn.model, step.model)))
        .map((step) => ({
          response_id: step.id, out: step.out, ms: step.ended - step.started,
          ttft_ms: step.first > step.started && step.first <= step.ended ? step.first - step.started : 0,
        }));
    });
  }

  async function readMagpie(turn, responseIds) {
    if (env.COMPOSER_METRICS_MAGPIE === "off" || !responseIds.size || !turn.model) return [];
    const root = path.join(env.XDG_CONFIG_HOME || path.join(homedir(), ".config"), "magpie");
    const file = storedFile(root, path.join(root, "usage.jsonl"));
    if (!file) return [];
    const contents = await readSmallLog(file, true);
    if (!contents) return [];
    const rows = new Map();
    for (const line of contents.split("\n")) {
      if (!line.includes(turn.sessionId)) continue;
      let row;
      try { row = JSON.parse(line); } catch { continue; }
      if (!row || row.status !== 200 || row.canceled || row.source === "reported" ||
          !Number.isSafeInteger(row.route_id) || row.route_id <= 0 ||
          row.kind || row.sub || row.compaction || row.for ||
          (row.native_session || row.session) !== turn.sessionId ||
          !responseIds.has(row.response_id)) continue;
      const model = cleanModel(row.model);
      const served = cleanModel(row.served);
      if (!matchingModel(turn.model, served || model) ||
          (model && !matchingModel(turn.model, model)) ||
          (model && served && !matchingModel(model, served))) continue;
      rows.set(row.response_id, row);
    }
    return [...rows.values()];
  }

  function matchesTotal(rows, turn) {
    const output = rows.reduce((sum, row) => sum + (validNumber(row.out) ? row.out : 0), 0);
    return rows.length > 0 && Number.isSafeInteger(turn.outputTokens) &&
      turn.outputTokens >= 0 && output <= turn.outputTokens * 1.25 + 64;
  }

  async function readMetrics(config, threadId, providerTurnId) {
    const empty = { providerTurnId, source: null, speed: null, ttft: null };
    try {
      const turn = loadTurn(config.dbPath, threadId, providerTurnId);
      if (!turn) return empty;
      const codex = turn.driver === "codex" ? await readCodexTurn(turn) : null;
      let native = codex?.ttft ? { source: "codex", speed: null, ttft: codex.ttft } : empty;
      const responseIds = codex?.responses ?? new Set();
      if (turn.driver === "antigravity") {
        try {
          const rows = readAntigravityTurn(config.stateDir, turn);
          native = summarize(rows, "antigravity");
          if (!matchesTotal(rows, turn)) native.speed = null;
          for (const { response_id: id } of rows) if (id) responseIds.add(id);
        } catch { /* This installation has no readable native conversation metadata. */ }
      }
      let magpie = empty;
      try {
        const rows = await readMagpie(turn, responseIds);
        magpie = summarize(rows, "magpie");
        if (!matchesTotal(rows, turn)) magpie.speed = null;
      } catch { /* The local Magpie ledger may be unavailable. */ }

      const speedSource = magpie.speed && (!magpie.speed.lowerBound || !native.speed) ? magpie : native;
      const ttftSource = magpie.ttft && (native.ttft?.scope !== "request" || speedSource === magpie)
        ? magpie : native;
      const source = speedSource.speed ? speedSource.source : ttftSource.ttft ? ttftSource.source : null;
      const ttft = ttftSource.ttft && ttftSource.source !== source
        ? { ...ttftSource.ttft, source: ttftSource.source } : ttftSource.ttft;
      return { providerTurnId, source, speed: speedSource.speed, ttft };
    } catch {
      return empty;
    }
  }

  return { readMetrics, summarize };
}

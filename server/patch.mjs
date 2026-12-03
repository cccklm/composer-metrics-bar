import { createHash } from "node:crypto";
import { createComposerTiming } from "./timing.mjs";

export const COMPOSER_SERVER_ENTRY = "apps/server/dist/server-B8LwMtOy.mjs";
const SERVER_SOURCE_HASH = "ACA92129C6B8B58C799AA0D619BEB19F1537403DA1D44F70625B45C1036A9D76";

export function applyComposerServerBundlePatch(source) {
  if (createHash("sha256").update(source).digest("hex").toUpperCase() !== SERVER_SOURCE_HASH) {
    throw new Error("Unexpected T3 timing server bundle SHA-256.");
  }
  const routeAnchor = "const layerDesktopReadinessProofRoute =";
  const layerAnchor = "layerOtlpTracesProxyRoute, layerDesktopReadinessProofRoute, layerAssetRoute";
  for (const anchor of [routeAnchor, layerAnchor]) {
    if (source.split(anchor).length !== 2) throw new Error("Expected one server patch anchor: " + anchor);
  }
  const setup = [
    'import * as __composerFs from "node:fs";',
    'import * as __composerPath from "node:path";',
    'import { homedir as __composerHomedir } from "node:os";',
    'const __composerTiming = (' + createComposerTiming.toString().replace(/\r\n/g, "\n") + ')({',
    '  fs: __composerFs, path: __composerPath, homedir: __composerHomedir,',
    '  DatabaseSync: NodeSqlite.DatabaseSync, env: process.env,',
    '});',
    'const __composerTimingRoute = add$2("GET", "/api/composer-metrics/turn", gen(function* () {',
    '  yield* authenticateRawRouteWithScope(AuthOrchestrationReadScope);',
    '  const request = yield* HttpServerRequest;',
    '  const query = getOrUndefined$2(requestUrl(request))?.searchParams;',
    '  const thread = query?.get("threadId");',
    '  const turn = query?.get("providerTurnId");',
    '  const headers = { "cache-control": "no-store" };',
    '  if (!thread || !turn || thread.length > 512 || turn.length > 512) return empty$6({ status: 400, headers });',
    '  const config = yield* ServerConfig$1;',
    '  const timing = yield* promise(() => __composerTiming.readMetrics(config, thread, turn));',
    '  return yield* json$1(timing, { headers });',
    '}));',
    '',
  ].join("\n");
  return {
    patchedSource: source.replace(routeAnchor, () => setup + routeAnchor)
      .replace(layerAnchor, () => "__composerTimingRoute, " + layerAnchor),
  };
}

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createPackageWithOptions } from "@electron/asar";
import { entryBytes, readArchive, sha256, verifyArchiveDiff, writePatchedArchive } from "../scripts/archive.mjs";
import { change, inspect, windowsBuild } from "../scripts/installer.mjs";

const cli = fileURLToPath(new URL("../cli.mjs", import.meta.url));
const bytes = (file) => fs.readFileSync(file);
const hash = (file) => sha256(bytes(file));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", input: "", windowsHide: true });

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "composer-metrics-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

async function fixture(t) {
  const dir = workspace(t);
  const source = path.join(dir, "entries");
  fs.mkdirSync(source);
  for (const [file, value] of Object.entries({ "view.js": "old", "other.js": "keep", "native.bin": "external" })) {
    fs.writeFileSync(path.join(source, file), value);
  }
  const target = path.join(dir, "server.asar");
  await createPackageWithOptions(source, target, { unpack: "*.bin" });
  const baseline = readArchive(target);
  const entry = "view.js";
  const payload = Buffer.from("new text");
  const { patchedArchiveHash } = writePatchedArchive(baseline, path.join(dir, "expected.asar"), entry, payload);
  const profile = { original: sha256(baseline.bytes), patched: patchedArchiveHash, entry, patch: () => ({ patchedSource: payload.toString() }) };
  return { dir, target, profile, baseline, payload };
}

test("installation and restoration preserve unrelated entries and keep a verified original backup", async (t) => {
  const { target, profile, baseline, payload } = await fixture(t);
  assert.equal(inspect(target, profile).state, "original");
  const { backup, state } = change(target, "install", profile);
  assert.equal(state, "installed");
  assert.equal(hash(backup), profile.original);
  const modified = readArchive(target);
  assert.equal(verifyArchiveDiff(baseline, modified, profile.entry, sha256(payload)), 1);
  assert.equal(entryBytes(modified, "other.js").toString(), "keep");
  assert.equal(fs.readFileSync(target + ".unpacked/native.bin", "utf8"), "external");
  assert.equal(change(target, "install", profile).state, "installed");
  assert.equal(change(target, "restore", profile).state, "original");
  assert.deepEqual(bytes(target), baseline.bytes);
  assert.equal(change(target, "restore", profile).state, "original");
  assert.equal(change(target, "install", profile).state, "installed");
});

test("known previous installs upgrade atomically from the verified backup and restore", async (t) => {
  const { dir, target, profile, baseline } = await fixture(t);
  const previous = profile.patched;
  const newEntries = new Map([["view.js", Buffer.from("next view")], ["other.js", Buffer.from("new server")]]);
  const next = writePatchedArchive(baseline, path.join(dir, "next.asar"), newEntries);
  const nextProfile = {
    original: profile.original, previous, patched: next.patchedArchiveHash,
    entries: [...newEntries].map(([entry, content]) => [entry, () => ({ patchedSource: content.toString() })]),
  };
  const old = change(target, "install", profile);
  assert.equal(inspect(target, nextProfile).state, "previous");
  assert.equal(change(target, "install", nextProfile).state, "installed");
  assert.equal(verifyArchiveDiff(baseline, readArchive(target),
    new Map([...newEntries].map(([entry, content]) => [entry, sha256(content)]))), 0);
  assert.equal(hash(old.backup), profile.original);
  assert.equal(change(target, "restore", nextProfile).state, "original");
  assert.equal(change(target, "install", profile).state, "installed");
  assert.equal(change(target, "restore", nextProfile).state, "original");
});

test("unknown or updated targets and missing or corrupt backups are preserved", async (t) => {
  const { target, profile } = await fixture(t);
  const { backup } = change(target, "install", profile);
  fs.writeFileSync(backup, "bad backup");
  assert.throws(() => change(target, "restore", profile), /integrity check/);
  assert.equal(hash(target), profile.patched);
  assert.equal(bytes(backup).toString(), "bad backup");
  fs.unlinkSync(backup);
  assert.throws(() => change(target, "install", profile), /backup required/);
  fs.writeFileSync(target, "app updated");
  for (const operation of ["restore", "install"]) assert.throws(() => change(target, operation, profile), /Unsupported archive/);
  assert.equal(bytes(target).toString(), "app updated");
});

test("directory links and hard-linked targets are refused before any write", async (t) => {
  const { target, profile, dir } = await fixture(t);
  const alias = path.join(workspace(t), "alias");
  fs.symlinkSync(dir, alias, process.platform === "win32" ? "junction" : "dir");
  const throughLink = path.join(alias, "server.asar");
  assert.throws(() => change(throughLink, "install", profile), /ordinary directory/);
  const copy = path.join(dir, "second-name");
  fs.linkSync(target, copy);
  assert.throws(() => change(target, "install", profile), /unlinked file/);
  assert.equal(hash(copy), profile.original);
  assert.equal(fs.existsSync(target + ".composer-metrics-bar.v0.1.13.bak"), false);
  assert.equal(fs.existsSync(target + ".composer-metrics-bar.lock"), false);
});

test("a busy target, an occupied lock or an unexpected generated archive cannot replace the original", async (t) => {
  const { target, profile, dir } = await fixture(t);
  fs.mkdirSync(target + ".composer-metrics-bar.lock");
  assert.throws(() => change(target, "install", profile), /holds the lock/);
  fs.rmdirSync(target + ".composer-metrics-bar.lock");
  const wrong = { ...profile, patched: "F".repeat(64) };
  assert.throws(() => change(target, "install", wrong), /Unexpected patched/);
  assert.equal(inspect(target, profile).hasBackup, false);
  const installedPath = fs.realpathSync.native(target);
  const rename = fs.renameSync;
  const spy = t.mock.method(fs, "renameSync", (from, to) => {
    if (to === installedPath) throw Object.assign(new Error("simulated busy target"), { code: "EBUSY" });
    return rename(from, to);
  });
  assert.throws(() => change(target, "install", profile), /busy target/);
  spy.mock.restore();
  assert.equal(hash(target), profile.original);
  assert.equal(inspect(target, profile).hasBackup, true);
  assert.equal(fs.readdirSync(dir).some((name) => name.includes(".temp-") || name.endsWith(".lock")), false);
  assert.equal(change(target, "install", profile).state, "installed");
});

test("CLI help and invalid inputs work without an installed application", (t) => {
  assert.equal(run("--help").status, 0);
  assert.notEqual(run("instal").status, 0);
  const dir = workspace(t);
  const file = path.join(dir, "server.asar");
  fs.writeFileSync(file, "unrecognized");
  const result = run("install", "--asar", file, "--yes");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unsupported archive/);
  assert.deepEqual(fs.readdirSync(dir), ["server.asar"]);
});

const official = process.env.T3_TEST_VANILLA_ASAR;
test("official Windows x64 archive installs and restores from the public CLI", {
  skip: !official && "Set T3_TEST_VANILLA_ASAR to the official resources/server.asar",
}, (t) => {
  const dir = path.join(workspace(t), "安装 test");
  fs.mkdirSync(dir);
  const target = path.join(dir, "server.asar");
  fs.copyFileSync(official, target);
  const invoke = (...args) => run(...args, "--asar", target);
  const checked = invoke("check");
  assert.equal(checked.status, 0, checked.stderr);
  assert.deepEqual(fs.readdirSync(dir), ["server.asar"]);
  assert.notEqual(invoke("install").status, 0, "non-interactive writes require explicit confirmation");
  assert.deepEqual(fs.readdirSync(dir), ["server.asar"]);
  for (const op of ["install", "install", "restore", "restore"]) {
    const result = invoke(op, "--yes");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(hash(target), op === "install" ? windowsBuild.patched : windowsBuild.original);
  }
  assert.equal(hash(inspect(target).backup), windowsBuild.original);
});

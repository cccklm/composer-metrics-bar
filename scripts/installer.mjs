import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { entryBytes, readArchive, sha256, withTempFile, writePatchedArchive } from "./archive.mjs";
import { applyComposerSpeedBundlePatch, THREAD_ROUTE_VIEW_ENTRY } from "../ui/composer-speed.mjs";
import { applyComposerServerBundlePatch, COMPOSER_SERVER_ENTRY } from "../server/patch.mjs";

export const windowsBuild = Object.freeze({
  original: "1A6F9C5A4E467F0870A15C3991D3CA587C900BEFD646F75A9F1BCFAB308C0543",
  patched: "C77D62B1037B469F5E7F79E2B97B8831AEA451D6A7934AD526E7ADAF549BF5FD",
  previous: "232C29248B8940E364BA123925D0BD6DBF96E6D59A6ED3CD36DC12373C2B6EE7",
  entries: [
    [THREAD_ROUTE_VIEW_ENTRY, applyComposerSpeedBundlePatch],
    [COMPOSER_SERVER_ENTRY, applyComposerServerBundlePatch],
  ],
});

function fileHash(file) {
  const descriptor = fs.openSync(file, "r");
  try {
    const hash = createHash("sha256");
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    let count;
    while ((count = fs.readSync(descriptor, buffer)) > 0) hash.update(buffer.subarray(0, count));
    return hash.digest("hex").toUpperCase();
  } finally {
    fs.closeSync(descriptor);
  }
}

function requirePlainFile(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1) throw new Error(`Expected an ordinary, unlinked file: ${file}`);
  // Windows short names can resolve to different text even for ordinary directories.
  // Inspect the components themselves before expanding any aliases.
  const root = path.parse(file).root;
  for (let dir = path.dirname(file); dir !== root; dir = path.dirname(dir)) {
    if (!fs.lstatSync(dir).isDirectory()) throw new Error(`Expected an ordinary directory: ${dir}`);
  }
}

function assertHash(file, expected) {
  requirePlainFile(file);
  if (fileHash(file) !== expected) throw new Error(`File changed or failed its integrity check: ${file}`);
}

function pathsFor(file) {
  const selected = path.resolve(file);
  if (selected.startsWith("\\\\") || path.basename(selected).toLowerCase() !== "server.asar") {
    throw new Error("Select a local T3 Code resources/server.asar file.");
  }
  requirePlainFile(selected);
  const target = fs.realpathSync.native(selected);
  if (target.startsWith("\\\\")) throw new Error("Select an archive on a local drive.");
  return { target, backup: target + ".composer-metrics-bar.v0.1.13.bak", lock: target + ".composer-metrics-bar.lock" };
}

function verifyBackup(backup, profile, required) {
  if (!fs.lstatSync(backup, { throwIfNoEntry: false })) {
    if (required) throw new Error(`Verified original backup required: ${backup}`);
    return false;
  }
  assertHash(backup, profile.original);
  return true;
}

export function inspect(file, profile = windowsBuild) {
  const { target, backup } = pathsFor(file);
  const digest = fileHash(target);
  if (digest !== profile.original && digest !== profile.patched && digest !== profile.previous) {
    throw new Error(`Unsupported archive SHA-256 ${digest}. This release supports the official Windows x64 v0.1.13 build.`);
  }
  const state = digest === profile.original ? "original" : digest === profile.patched ? "installed" : "previous";
  const hasBackup = verifyBackup(backup, profile, state !== "original");
  return { target, backup, hasBackup, state };
}

// Stage each write beside its destination so the final rename stays on one volume.
function copyVerified(source, destination, expected, beforePublish) {
  withTempFile(destination, (temporary) => {
    fs.copyFileSync(source, temporary, fs.constants.COPYFILE_EXCL);
    assertHash(temporary, expected);
    beforePublish();
    fs.renameSync(temporary, destination);
  });
}

export function change(file, command, profile = windowsBuild) {
  if (command !== "install" && command !== "restore") throw new Error("Unknown operation.");
  const { target, backup, lock } = pathsFor(file);
  try {
    fs.mkdirSync(lock);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error(`Another operation holds the lock: ${lock}. See the README for interrupted operations.`);
  }
  try {
    const current = inspect(target, profile);
    if (current.state === (command === "install" ? "installed" : "original")) return current;
    const currentHash = current.state === "original" ? profile.original
      : current.state === "previous" ? profile.previous : profile.patched;
    if (command === "restore") {
      copyVerified(backup, target, profile.original, () => assertHash(target, currentHash));
    } else {
      const original = readArchive(current.state === "original" ? target : backup);
      if (sha256(original.bytes) !== profile.original) throw new Error("The archive changed before patching.");
      const replacements = new Map((profile.entries ?? [[profile.entry, profile.patch]]).map(([entry, patch]) => {
        const { patchedSource } = patch(entryBytes(original, entry).toString("utf8"));
        return [entry, Buffer.from(patchedSource, "utf8")];
      }));
      withTempFile(target, (candidate) => {
        const result = writePatchedArchive(original, candidate, replacements);
        if (result.patchedArchiveHash !== profile.patched) throw new Error("Unexpected patched archive SHA-256.");
        if (!current.hasBackup) {
          copyVerified(target, backup, profile.original, () => {
            if (fs.lstatSync(backup, { throwIfNoEntry: false })) throw new Error("The backup path became occupied.");
          });
        }
        assertHash(backup, profile.original);
        assertHash(target, currentHash);
        fs.renameSync(candidate, target);
      });
    }
    return inspect(target, profile);
  } finally {
    fs.rmdirSync(lock);
  }
}

import { createHash } from "node:crypto";
import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";

// The installed archive's content and Electron's existing ASAR layout are retained.
const asar = import.meta.resolve("@electron/asar");
const { Pickle } = await import(new URL("./pickle.js", asar));
const { getFileIntegrityFromBuffer } = await import(new URL("./integrity.js", asar));

export const CHAT_ENTRY = "apps/server/dist/client/assets/ThreadRouteView-CBonv_3i.js";

export function sha256(data) {
  return createHash("sha256").update(data).digest("hex").toUpperCase();
}

export function readArchive(file) {
  const bytes = fs.readFileSync(file);
  const headerSize = Pickle.createFromBuffer(bytes.subarray(0, 8)).createIterator().readUInt32();
  const dataStart = 8 + headerSize;
  if (headerSize < 8 || dataStart > bytes.length) throw new Error("Invalid ASAR header size.");
  const header = JSON.parse(Pickle.createFromBuffer(bytes.subarray(8, dataStart)).createIterator().readString());
  return { bytes, header, dataStart };
}

function findEntry(header, entry) {
  let node = header;
  for (const part of entry.split("/")) {
    node = node.files?.[part];
    if (node === undefined) throw new Error(`Missing ASAR entry: ${entry}`);
  }
  return node;
}

function packedBytes(archive, node) {
  const offset = Number(node.offset);
  const size = node.size;
  const start = archive.dataStart + offset;
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(size) || size < 0 ||
      start + size > archive.bytes.length || node.unpacked || node.link !== undefined) {
    throw new Error("Invalid packed ASAR entry.");
  }
  return archive.bytes.subarray(start, start + size);
}

export function entryBytes(archive, entry) {
  return packedBytes(archive, findEntry(archive.header, entry));
}

function compareEntries(before, after, oldNode, newNode, changedPath, path = "") {
  const { offset: oldOffset, files: oldFiles, ...oldMetadata } = oldNode;
  const { offset: newOffset, files: newFiles, ...newMetadata } = newNode;
  if (path === changedPath) {
    const { integrity: oldIntegrity, size: oldSize, ...oldOtherMetadata } = oldMetadata;
    const { integrity: newIntegrity, size: newSize, ...newOtherMetadata } = newMetadata;
    if (!isDeepStrictEqual(oldOtherMetadata, newOtherMetadata)) {
      throw new Error(`Unexpected ASAR metadata change: ${path}`);
    }
    return 0;
  }
  if (!isDeepStrictEqual(oldMetadata, newMetadata) ||
      !isDeepStrictEqual(Object.keys(oldFiles ?? {}).sort(), Object.keys(newFiles ?? {}).sort())) {
    throw new Error(`Unexpected ASAR metadata change: ${path || "/"}`);
  }
  if (oldFiles) {
    let count = 0;
    for (const name of Object.keys(oldFiles)) {
      count += compareEntries(before, after, oldFiles[name], newFiles[name], changedPath,
        path ? `${path}/${name}` : name);
    }
    return count;
  }
  if (oldOffset !== undefined || newOffset !== undefined) {
    if (!packedBytes(before, oldNode).equals(packedBytes(after, newNode))) {
      throw new Error(`Unexpected ASAR payload change: ${path}`);
    }
    return 1;
  }
  return 0;
}

export function verifyArchiveDiff(before, after, changedPath, expectedHash) {
  const target = findEntry(after.header, changedPath);
  const payload = packedBytes(after, target);
  if (sha256(payload) !== expectedHash ||
      !isDeepStrictEqual(target.integrity, getFileIntegrityFromBuffer(payload))) {
    throw new Error(`Changed ASAR entry failed integrity verification: ${changedPath}`);
  }
  return compareEntries(before, after, before.header, after.header, changedPath);
}

function shiftOffsets(node, oldOffset, delta) {
  if (node.files) {
    for (const child of Object.values(node.files)) shiftOffsets(child, oldOffset, delta);
  } else if (node.offset !== undefined && Number(node.offset) > oldOffset) {
    node.offset = String(Number(node.offset) + delta);
  }
}

export function withTempFile(target, action) {
  const directory = fs.mkdtempSync(`${target}.temp-`);
  const file = `${directory}/archive`;
  try {
    return action(file);
  } finally {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(directory);
  }
}

export function writePatchedArchive(before, destination, changedPath, replacement) {
  const header = structuredClone(before.header);
  const node = findEntry(header, changedPath);
  const oldOffset = Number(node.offset);
  const oldSize = packedBytes(before, node).length;
  const start = before.dataStart + oldOffset;
  shiftOffsets(header, oldOffset, replacement.length - oldSize);
  node.size = replacement.length;
  node.integrity = getFileIntegrityFromBuffer(replacement);
  const headerPickle = Pickle.createEmpty();
  headerPickle.writeString(JSON.stringify(header));
  const nextHeader = headerPickle.toBuffer();
  const lengthPickle = Pickle.createEmpty();
  lengthPickle.writeUInt32(nextHeader.length);

  return withTempFile(destination, (temp) => {
    const descriptor = fs.openSync(temp, "wx");
    try {
      for (const bytes of [lengthPickle.toBuffer(), nextHeader, before.bytes.subarray(before.dataStart, start),
        replacement, before.bytes.subarray(start + oldSize)]) {
        fs.writeFileSync(descriptor, bytes);
      }
      fs.fsyncSync(descriptor);
    } finally {
      fs.closeSync(descriptor);
    }
    const patched = readArchive(temp);
    const count = verifyArchiveDiff(before, patched, changedPath, sha256(replacement));
    fs.renameSync(temp, destination);
    return { patchedArchiveHash: sha256(patched.bytes), unchangedPackedEntries: count };
  });
}

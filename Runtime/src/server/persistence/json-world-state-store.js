import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import { dirname } from "node:path";

const FORMAT = "astrea-world-state";
const DEFAULT_MAX_BYTES = 16 * 1024 * 1024;

export class WorldStateConflictError extends Error {
  constructor(expectedRevision, actualRevision) {
    super(`World state revision conflict: expected ${expectedRevision}, found ${actualRevision}`);
    this.name = "WorldStateConflictError";
    this.expectedRevision = expectedRevision;
    this.actualRevision = actualRevision;
  }
}

function isPlainRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneJsonRecord(value) {
  if (!isPlainRecord(value)) throw new TypeError("World state must be a plain JSON object");
  let encoded;
  try {
    encoded = JSON.stringify(value);
  } catch {
    throw new TypeError("World state must contain only JSON-serializable values");
  }
  if (typeof encoded !== "string") throw new TypeError("World state must be JSON-serializable");
  return { encoded, value: JSON.parse(encoded) };
}

function validateEnvelope(envelope, schemaVersion) {
  if (!isPlainRecord(envelope) || envelope.format !== FORMAT) {
    throw new Error("World state file has an invalid format");
  }
  if (envelope.schemaVersion !== schemaVersion) {
    throw new Error(`Unsupported world state schema version: ${envelope.schemaVersion}`);
  }
  if (!Number.isSafeInteger(envelope.revision) || envelope.revision < 1) {
    throw new Error("World state revision is invalid");
  }
  if (typeof envelope.savedAt !== "string" || !Number.isFinite(Date.parse(envelope.savedAt))) {
    throw new Error("World state savedAt timestamp is invalid");
  }
  const cloned = cloneJsonRecord(envelope.state);
  return Object.freeze({
    format: FORMAT,
    schemaVersion,
    revision: envelope.revision,
    savedAt: envelope.savedAt,
    state: cloned.value
  });
}

/**
 * Atomic, versioned JSON persistence for local development and single-process
 * deployments. Production multi-instance deployments must replace this adapter
 * with a transactional database implementation.
 */
export class JsonWorldStateStore {
  #filePath;
  #schemaVersion;
  #maxBytes;
  #revision = 0;
  #writeQueue = Promise.resolve();

  constructor({ filePath, schemaVersion = 1, maxBytes = DEFAULT_MAX_BYTES } = {}) {
    if (typeof filePath !== "string" || filePath.trim().length === 0) {
      throw new TypeError("A world state filePath is required");
    }
    if (!Number.isSafeInteger(schemaVersion) || schemaVersion < 1) {
      throw new TypeError("schemaVersion must be a positive safe integer");
    }
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
      throw new TypeError("maxBytes must be a positive safe integer");
    }
    this.#filePath = filePath;
    this.#schemaVersion = schemaVersion;
    this.#maxBytes = maxBytes;
  }

  async #readEnvelope() {
    let contents;
    try {
      contents = await readFile(this.#filePath, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
    if (Buffer.byteLength(contents, "utf8") > this.#maxBytes) {
      throw new Error("World state file exceeds the configured size limit");
    }
    let parsed;
    try {
      parsed = JSON.parse(contents);
    } catch {
      throw new Error("World state file contains invalid JSON");
    }
    return validateEnvelope(parsed, this.#schemaVersion);
  }

  async load() {
    const envelope = await this.#readEnvelope();
    this.#revision = envelope?.revision ?? 0;
    return envelope;
  }

  async save(state, { expectedRevision } = {}) {
    const task = async () => {
      const cloned = cloneJsonRecord(state);
      const current = await this.#readEnvelope();
      const actualRevision = current?.revision ?? 0;
      const expected = expectedRevision ?? this.#revision;
      if (!Number.isSafeInteger(expected) || expected < 0) {
        throw new TypeError("expectedRevision must be a non-negative safe integer");
      }
      if (expected !== actualRevision) {
        throw new WorldStateConflictError(expected, actualRevision);
      }

      const envelope = {
        format: FORMAT,
        schemaVersion: this.#schemaVersion,
        revision: actualRevision + 1,
        savedAt: new Date().toISOString(),
        state: cloned.value
      };
      const serialized = JSON.stringify(envelope);
      if (Buffer.byteLength(serialized, "utf8") > this.#maxBytes) {
        throw new Error("World state snapshot exceeds the configured size limit");
      }

      await mkdir(dirname(this.#filePath), { recursive: true });
      const temporaryPath = `${this.#filePath}.${process.pid}.${randomUUID()}.tmp`;
      let handle;
      try {
        handle = await open(temporaryPath, "wx", 0o600);
        await handle.writeFile(serialized, "utf8");
        await handle.sync();
        await handle.close();
        handle = null;
        await rename(temporaryPath, this.#filePath);
        try {
          const directory = await open(dirname(this.#filePath), "r");
          await directory.sync();
          await directory.close();
        } catch {
          // Directory fsync is not supported on every platform.
        }
      } finally {
        if (handle) await handle.close().catch(() => {});
        await unlink(temporaryPath).catch(error => {
          if (error.code !== "ENOENT") throw error;
        });
      }

      this.#revision = envelope.revision;
      return Object.freeze({
        format: envelope.format,
        schemaVersion: envelope.schemaVersion,
        revision: envelope.revision,
        savedAt: envelope.savedAt,
        state: cloned.value
      });
    };

    const result = this.#writeQueue.then(task, task);
    this.#writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  get revision() {
    return this.#revision;
  }
}

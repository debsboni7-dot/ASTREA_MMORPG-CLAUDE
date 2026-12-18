import { cloneJson, deepFreeze, isPlainObject } from "../core/behavior/behavior-validator.js";

export const REPLICATION_PROTOCOL_VERSION = 1;
export const MAX_REPLICATION_MESSAGE_BYTES = 256 * 1024;
const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;
const validId = value => typeof value === "string" && idPattern.test(value);
const validRevision = value => Number.isSafeInteger(value) && value >= 0;

function cloneMessage(input, maxBytes) {
  if (!isPlainObject(input)) throw new TypeError("Replication message must be an object");
  if (!Number.isInteger(maxBytes) || maxBytes < 1) throw new RangeError("maxBytes must be a positive integer");
  let raw;
  try { raw = JSON.stringify(input); } catch { throw new TypeError("Replication message must be JSON serializable"); }
  if (typeof raw !== "string") throw new TypeError("Replication message must be JSON serializable");
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    throw new RangeError(`Replication message exceeds maximum size of ${maxBytes} bytes`);
  }
  return cloneJson(input, "replication message");
}

export function createWorldSnapshot({ worldId, revision, serverTick, state }) {
  const message = {
    protocolVersion: REPLICATION_PROTOCOL_VERSION,
    type: "world.snapshot",
    worldId,
    revision,
    serverTick,
    state
  };
  return validateReplicationMessage(message);
}

export function createWorldDelta({ worldId, baseRevision, revision, serverTick, events }) {
  const message = {
    protocolVersion: REPLICATION_PROTOCOL_VERSION,
    type: "world.delta",
    worldId,
    baseRevision,
    revision,
    serverTick,
    events
  };
  return validateReplicationMessage(message);
}

export function createResumeRequest({ worldId, lastRevision }) {
  const message = {
    protocolVersion: REPLICATION_PROTOCOL_VERSION,
    type: "world.resume",
    worldId,
    lastRevision
  };
  return validateReplicationMessage(message);
}

export function validateReplicationMessage(input, { maxBytes = MAX_REPLICATION_MESSAGE_BYTES } = {}) {
  const message = cloneMessage(input, maxBytes);
  const allowedByType = {
    "world.snapshot": ["protocolVersion", "type", "worldId", "revision", "serverTick", "state"],
    "world.delta": ["protocolVersion", "type", "worldId", "baseRevision", "revision", "serverTick", "events"],
    "world.resume": ["protocolVersion", "type", "worldId", "lastRevision"]
  };

  if (message.protocolVersion !== REPLICATION_PROTOCOL_VERSION) {
    throw new RangeError("Unsupported replication protocol version");
  }
  const allowed = allowedByType[message.type];
  if (!allowed) throw new TypeError("Unsupported replication message type");
  if (Object.keys(message).some(key => !allowed.includes(key))) {
    throw new TypeError("Unknown replication message field");
  }
  if (!validId(message.worldId)) throw new TypeError("worldId is required");
  if (message.type === "world.snapshot") {
    if (!validRevision(message.revision)) throw new RangeError("Snapshot revision must be a non-negative safe integer");
    if (!validRevision(message.serverTick)) throw new RangeError("Snapshot serverTick must be a non-negative safe integer");
    if (!isPlainObject(message.state)) throw new TypeError("Snapshot state must be an object");
  }
  if (message.type === "world.delta") {
    if (!validRevision(message.baseRevision) || !validRevision(message.revision) || message.revision <= message.baseRevision) {
      throw new RangeError("Delta revision must be greater than its valid baseRevision");
    }
    if (!validRevision(message.serverTick)) throw new RangeError("Delta serverTick must be a non-negative safe integer");
    if (!Array.isArray(message.events)) throw new TypeError("Delta events must be an array");
    if (message.events.length < 1 || message.events.some(event => !isPlainObject(event))) {
      throw new TypeError("Delta events must contain at least one event object");
    }
  }
  if (message.type === "world.resume" && !validRevision(message.lastRevision)) {
    throw new RangeError("Resume lastRevision must be a non-negative safe integer");
  }
  return deepFreeze(message);
}

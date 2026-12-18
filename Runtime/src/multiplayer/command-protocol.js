import { cloneJson, deepFreeze, isPlainObject } from "../core/behavior/behavior-validator.js";

export const PROTOCOL_VERSION = 1;
export const MAX_COMMAND_BYTES = 4096;
export const CLIENT_COMMAND_TYPES = Object.freeze([
  "player.move", "player.interact", "combat.attack", "inventory.use", "character.equip", "character.unequip"
]);

const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;
const validId = value => typeof value === "string" && idPattern.test(value);
const finiteUnit = value => Number.isFinite(value) && value >= -1 && value <= 1;

function validatePayload(type, payload) {
  if (!isPlainObject(payload)) throw new TypeError("Command payload must be an object");

  switch (type) {
    case "player.move": {
      const keys = Object.keys(payload);
      if (keys.some(key => !["direction", "sprint"].includes(key))) throw new TypeError("Unknown player.move payload field");
      if (!isPlainObject(payload.direction) || !finiteUnit(payload.direction.x) || !finiteUnit(payload.direction.z)) {
        throw new TypeError("Movement direction x and z must be finite values between -1 and 1");
      }
      if (payload.sprint !== undefined && typeof payload.sprint !== "boolean") throw new TypeError("sprint must be boolean");
      return;
    }
    case "player.interact":
      if (Object.keys(payload).some(key => !["targetId", "action"].includes(key))) throw new TypeError("Unknown player.interact payload field");
      if (!validId(payload.targetId) || !validId(payload.action)) throw new TypeError("Interaction targetId and action are required");
      return;
    case "combat.attack":
      if (Object.keys(payload).some(key => !["targetId", "techniqueId"].includes(key))) throw new TypeError("Unknown combat.attack payload field");
      if (!validId(payload.targetId) || !validId(payload.techniqueId)) throw new TypeError("Attack targetId and techniqueId are required");
      return;
    case "inventory.use":
      if (Object.keys(payload).some(key => !["itemId", "quantity"].includes(key))) throw new TypeError("Unknown inventory.use payload field");
      if (!validId(payload.itemId)) throw new TypeError("itemId is required");
      if (payload.quantity !== undefined && (!Number.isInteger(payload.quantity) || payload.quantity < 1 || payload.quantity > 99)) {
        throw new RangeError("quantity must be an integer between 1 and 99");
      }
      return;
    case "character.equip":
      if (Object.keys(payload).some(key => !["itemId", "slot"].includes(key))) throw new TypeError("Unknown character.equip payload field");
      if (!validId(payload.itemId) || !validId(payload.slot)) throw new TypeError("Equip itemId and slot are required");
      return;
    case "character.unequip":
      if (Object.keys(payload).some(key => key !== "slot")) throw new TypeError("Unknown character.unequip payload field");
      if (!validId(payload.slot)) throw new TypeError("Unequip slot is required");
      return;
    default:
      throw new Error(`Unsupported client command: ${type}`);
  }
}

export function validateClientCommand(input, { maxBytes = MAX_COMMAND_BYTES } = {}) {
  if (!isPlainObject(input)) throw new TypeError("Command envelope must be an object");
  if (!Number.isInteger(maxBytes) || maxBytes < 1) throw new RangeError("maxBytes must be a positive integer");
  let raw;
  try {
    raw = JSON.stringify(input);
  } catch {
    throw new TypeError("Command must be JSON serializable");
  }
  if (typeof raw !== "string") throw new TypeError("Command must be JSON serializable");
  const encodedBytes = new TextEncoder().encode(raw).byteLength;
  if (encodedBytes > maxBytes) throw new RangeError(`Command exceeds maximum size of ${maxBytes} bytes`);
  const command = cloneJson(input, "command");
  const allowed = new Set(["protocolVersion", "requestId", "sequence", "type", "payload"]);
  if (Object.keys(command).some(key => !allowed.has(key))) throw new TypeError("Unknown command envelope field");
  if (command.protocolVersion !== PROTOCOL_VERSION) throw new RangeError("Unsupported protocol version");
  if (!validId(command.requestId)) throw new TypeError("requestId is required");
  if (!Number.isSafeInteger(command.sequence) || command.sequence < 1) throw new RangeError("sequence must be a positive safe integer");
  if (typeof command.type !== "string") throw new TypeError("Command type is required");

  validatePayload(command.type, command.payload);
  return deepFreeze(command);
}

export class SessionSequenceGate {
  #lastSequence = new Map();

  accept(sessionId, input) {
    if (!validId(sessionId)) throw new TypeError("Server session id is required");
    const command = validateClientCommand(input);
    const previous = this.#lastSequence.get(sessionId) ?? 0;
    if (command.sequence <= previous) {
      return { accepted: false, reason: "replayed-or-out-of-order", lastSequence: previous };
    }
    this.#lastSequence.set(sessionId, command.sequence);
    return { accepted: true, command, lastSequence: command.sequence };
  }

  forget(sessionId) {
    return this.#lastSequence.delete(sessionId);
  }

  lastSequence(sessionId) {
    return this.#lastSequence.get(sessionId) ?? 0;
  }
}

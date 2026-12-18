import { CLIENT_COMMAND_TYPES, SessionSequenceGate } from "../multiplayer/command-protocol.js";
import { cloneJson, deepFreeze, isPlainObject } from "../core/behavior/behavior-validator.js";

const supportedTypes = new Set(CLIENT_COMMAND_TYPES);

export class CommandDispatcher {
  #sequenceGate;
  #handlers = new Map();

  constructor({ sequenceGate = new SessionSequenceGate() } = {}) {
    if (!sequenceGate || typeof sequenceGate.accept !== "function") {
      throw new TypeError("A valid session sequence gate is required");
    }
    this.#sequenceGate = sequenceGate;
  }

  registerHandler(commandType, handler) {
    if (!supportedTypes.has(commandType)) throw new Error(`Unsupported command handler type: ${commandType}`);
    if (typeof handler !== "function") throw new TypeError("Command handler must be a trusted server function");
    if (this.#handlers.has(commandType)) throw new Error(`Command handler already registered: ${commandType}`);
    this.#handlers.set(commandType, handler);
    return this;
  }

  async dispatch(sessionId, input, sessionContext) {
    if (!isPlainObject(sessionContext) || typeof sessionContext.playerId !== "string" || sessionContext.playerId.trim() === "") {
      throw new TypeError("Authenticated server session context with playerId is required");
    }
    if (sessionContext.serverTick !== undefined && (!Number.isSafeInteger(sessionContext.serverTick) || sessionContext.serverTick < 0)) {
      throw new RangeError("serverTick must be a non-negative safe integer");
    }

    const sequence = this.#sequenceGate.accept(sessionId, input);
    if (!sequence.accepted) {
      return deepFreeze({
        status: "rejected",
        reason: sequence.reason,
        lastSequence: sequence.lastSequence
      });
    }

    const { command } = sequence;
    const handler = this.#handlers.get(command.type);
    if (!handler) {
      return deepFreeze({
        status: "rejected",
        reason: "no-authoritative-handler",
        requestId: command.requestId,
        sequence: command.sequence
      });
    }

    const trustedContext = deepFreeze({
      sessionId,
      playerId: sessionContext.playerId,
      serverTick: sessionContext.serverTick ?? 0
    });
    const result = await handler({
      context: trustedContext,
      command
    });
    const events = result === undefined || result === null ? [] : result;
    if (!Array.isArray(events)) throw new TypeError("Authoritative command handlers must return an event array");

    return deepFreeze({
      status: "accepted",
      requestId: command.requestId,
      sequence: command.sequence,
      playerId: trustedContext.playerId,
      events: cloneJson(events, "authoritative events")
    });
  }

  clearSession(sessionId) {
    return this.#sequenceGate.forget(sessionId);
  }
}
